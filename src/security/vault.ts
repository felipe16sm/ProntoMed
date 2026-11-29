/**
 * Cofre de chaves do ProntoMed (vários profissionais, um único banco).
 *
 * Hierarquia:
 *   DEK (256 bits aleatórios) → chave do banco SQLCipher, compartilhada pela equipe
 *     └─ para cada conta (profissional):
 *          ├─ embrulhada com KEK_senha = Argon2id(senha, salt, secret = pepper)  [account.password]
 *          └─ embrulhada com KEK_rec   = Argon2id(código de recuperação, salt)   [account.recovery]
 *
 * - Cada cópia da DEK usa AES-256-GCM com AAD contendo o id da conta: um blob não pode
 *   ser trocado entre contas.
 * - O pepper fica no SecureStore (Android Keystore) e nunca sai do aparelho.
 * - A senha nunca é armazenada: a verificação é o próprio sucesso do AES-GCM.
 * - Usuário, nome e área de cada conta ficam no cofre (fora do banco) para permitir o
 *   autocompletar na tela de login.
 * - Cadastrar uma conta exige a senha de um profissional já cadastrado (para obter a DEK).
 *
 * Migração: o formato anterior (usuário único, `version` 1 ou 2) é lido e convertido para
 * o formato de contas no primeiro login ou recuperação de senha bem-sucedidos.
 */
import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { TEST_TOOLS_ENABLED } from '@/constants/build-flags';
import { deleteDatabaseIfExists, openEncryptedDatabase, type Database } from '@/db/database';
import {
  deleteProfessional,
  getProfessional,
  insertProfessional,
} from '@/db/professional-repository';
import { LEGACY_PROFESSIONAL_ID, type AccountSummary, type Profession } from '@/types/professional';
import { normalizeUsername } from '@/validation/professional';

import { KEY_LENGTH, openSealed, randomBytes, sealBytes } from './crypto';
import { bytesToHex, hexToBytes, wipe } from './encoding';
import { deriveKey, isCurrentKdf, newKdfParams, type KdfParams } from './kdf';
import { generateRecoveryCode, normalizeRecoveryCode } from './recovery-code';
import { normalizeSecret } from './validation';

/**
 * Contas de teste (criadas pelos botões de desenvolvimento, com senha trivial) só funcionam quando
 * as ferramentas de teste estão ligadas (desenvolvimento ou APK de teste). Num build de produção
 * ficam ocultas e bloqueadas, caso esses dados tenham sobrado no aparelho por engano.
 */
const TEST_ACCOUNTS_ALLOWED = TEST_TOOLS_ENABLED;

const MAX_FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30_000;
const MAX_LOCKOUT_MS = 15 * 60_000;

const KEYS = {
  meta: 'prontomed.vault.v1.meta',
  pepper: 'prontomed.vault.v1.pepper',
  throttle: (accountId: string) => `prontomed.vault.v1.throttle.${accountId}`,
  // Chaves de versões anteriores, removidas na inicialização.
  legacyThrottle: 'prontomed.vault.v1.throttle',
  legacyBiometricDek: 'prontomed.vault.v1.biometric-dek',
  legacyBiometricEnabled: 'prontomed.vault.v1.biometric-enabled',
} as const;

/** `aad: 2` = AAD por conta. Sem o campo = formato de usuário único (AAD v1). */
type WrappedKey = { kdf: KdfParams; wrapped: string; aad?: 2 };
/** Formato gravado antes do Argon2id: PBKDF2-SHA256 implícito, AAD v1. */
type LegacyWrappedKey = { iterations: number; salt: string; wrapped: string };
type StoredWrap = WrappedKey | LegacyWrappedKey;

type Account = AccountSummary & {
  password: StoredWrap;
  recovery: StoredWrap;
  createdAt: string;
};

type VaultMeta = { version: 3; accounts: Account[]; createdAt: string };

/** Formato de usuário único (versões 1 e 2). */
type LegacyMeta = {
  version: 1 | 2;
  email: string;
  password: StoredWrap;
  recovery: StoredWrap;
  createdAt: string;
};

/** Estado carregado do cofre; o formato antigo é convertido em memória para uma conta. */
type VaultState = { meta: VaultMeta; legacyEmail: string | null };

type Throttle = { failures: number; lockedUntil: number };

export type VaultErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'INVALID_RECOVERY_CODE'
  | 'LOCKED_OUT'
  | 'NOT_REGISTERED'
  | 'USERNAME_TAKEN';

export class VaultError extends Error {
  constructor(
    public readonly code: VaultErrorCode,
    message: string,
    public readonly retryAt?: number,
  ) {
    super(message);
    this.name = 'VaultError';
  }
}

export type UnlockResult = { db: Database; account: AccountSummary };
/** Resultado de fluxos que geram um novo código de recuperação (deve ser exibido ao usuário). */
export type SetupResult = UnlockResult & { recoveryCode: string };

// ───────────────────────── AAD ─────────────────────────

function passwordAad(account: Account, wrap: StoredWrap, legacyEmail: string | null) {
  return 'aad' in wrap && wrap.aad === 2
    ? `prontomed:dek:password:v2:${account.id}`
    : `prontomed:dek:password:v1:${legacyEmail ?? ''}`;
}

function recoveryAad(account: Account, wrap: StoredWrap) {
  return 'aad' in wrap && wrap.aad === 2
    ? `prontomed:dek:recovery:v2:${account.id}`
    : 'prontomed:dek:recovery:v1';
}

function kdfOf(key: StoredWrap): KdfParams {
  return 'kdf' in key
    ? key.kdf
    : { alg: 'pbkdf2-sha256', salt: key.salt, iterations: key.iterations };
}

// ───────────────────────── armazenamento ─────────────────────────

/** Usuário derivado do e-mail da conta antiga: "felipe.s+x@…" → "felipe.s.x". */
function legacyUsername(email: string): string {
  const local = normalizeUsername(email.split('@')[0] ?? '')
    .replace(/[^a-z0-9._-]/g, '.')
    .replace(/^[^a-z]+/, '');
  return (local.length >= 3 ? local : `usuario.${local}`).slice(0, 30);
}

async function loadState(): Promise<VaultState | null> {
  const raw = await SecureStore.getItemAsync(KEYS.meta);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as VaultMeta | LegacyMeta;
  if (parsed.version === 3) return { meta: parsed, legacyEmail: null };

  const username = legacyUsername(parsed.email);
  return {
    legacyEmail: parsed.email,
    meta: {
      version: 3,
      createdAt: parsed.createdAt,
      accounts: [
        {
          id: LEGACY_PROFESSIONAL_ID,
          username,
          name: username, // o nome está no banco; é preenchido na migração
          profession: 'medicina',
          password: parsed.password,
          recovery: parsed.recovery,
          createdAt: parsed.createdAt,
        },
      ],
    },
  };
}

async function requireState(): Promise<VaultState> {
  const state = await loadState();
  if (!state) throw new VaultError('NOT_REGISTERED', 'Nenhum profissional cadastrado neste aparelho.');
  return state;
}

/** Gravar o meta em uma única chave torna cada atualização atômica. */
async function writeMeta(meta: VaultMeta) {
  await SecureStore.setItemAsync(KEYS.meta, JSON.stringify(meta));
}

function summary({ id, username, name, profession, isTest }: Account): AccountSummary {
  return { id, username, name, profession, isTest: isTest ?? false };
}

function findAccount(state: VaultState, accountId: string): Account | null {
  return state.meta.accounts.find((a) => a.id === accountId) ?? null;
}

/**
 * Substitui a conta no meta e grava. Se o cofre ainda estava no formato antigo,
 * completa a migração usando o nome e a área gravados no banco.
 */
async function saveAccount(state: VaultState, db: Database, account: Account): Promise<Account> {
  let updated = account;
  if (state.legacyEmail !== null) {
    const professional = await getProfessional(db, account.id);
    if (professional) {
      updated = { ...account, name: professional.name, profession: professional.profession };
    }
  }
  const meta: VaultMeta = {
    ...state.meta,
    accounts: state.meta.accounts.map((a) => (a.id === updated.id ? updated : a)),
  };
  await writeMeta(meta);
  return updated;
}

async function readPepper(): Promise<Uint8Array> {
  const hex = await SecureStore.getItemAsync(KEYS.pepper);
  if (!hex) {
    throw new Error('Material de chave ausente no Keystore. Use o código de recuperação.');
  }
  return hexToBytes(hex);
}

/** Na recuperação, recria o pepper se ele tiver sido perdido no Keystore. */
async function ensurePepper() {
  if (!(await SecureStore.getItemAsync(KEYS.pepper))) {
    await SecureStore.setItemAsync(KEYS.pepper, bytesToHex(randomBytes(KEY_LENGTH)));
  }
}

export async function isRegistered(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEYS.meta)) !== null;
}

/** Contas para o autocompletar do login, em ordem alfabética. */
export async function listAccounts(): Promise<AccountSummary[]> {
  const state = await loadState();
  if (!state) return [];
  return state.meta.accounts
    .filter((a) => TEST_ACCOUNTS_ALLOWED || !a.isTest)
    .map(summary)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Remove chaves de versões anteriores (biometria e limite de tentativas global). */
export async function cleanupLegacyKeys() {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.legacyBiometricEnabled),
    SecureStore.deleteItemAsync(KEYS.legacyBiometricDek, { requireAuthentication: true }),
    SecureStore.deleteItemAsync(KEYS.legacyThrottle),
  ]).catch(() => {});
}

// ───────────────────────── limitação de tentativas (por conta) ─────────────────────────

async function readThrottle(accountId: string): Promise<Throttle> {
  const raw = await SecureStore.getItemAsync(KEYS.throttle(accountId));
  return raw ? (JSON.parse(raw) as Throttle) : { failures: 0, lockedUntil: 0 };
}

export async function getLockoutUntil(accountId: string): Promise<number | null> {
  const { lockedUntil } = await readThrottle(accountId);
  return lockedUntil > Date.now() ? lockedUntil : null;
}

function lockedOut(until: number) {
  return new VaultError('LOCKED_OUT', 'Muitas tentativas incorretas. Aguarde para tentar novamente.', until);
}

async function registerFailure(accountId: string): Promise<number | null> {
  const t = await readThrottle(accountId);
  t.failures += 1;
  if (t.failures >= MAX_FREE_ATTEMPTS) {
    const exp = t.failures - MAX_FREE_ATTEMPTS;
    t.lockedUntil = Date.now() + Math.min(BASE_LOCKOUT_MS * 2 ** exp, MAX_LOCKOUT_MS);
  }
  await SecureStore.setItemAsync(KEYS.throttle(accountId), JSON.stringify(t));
  return t.lockedUntil > Date.now() ? t.lockedUntil : null;
}

async function unwrapOrFail(
  accountId: string,
  unwrap: () => Promise<Uint8Array | null>,
  error: VaultError,
): Promise<Uint8Array> {
  const until = await getLockoutUntil(accountId);
  if (until) throw lockedOut(until);
  const dek = await unwrap();
  if (!dek || dek.length !== KEY_LENGTH) {
    const lockedUntil = await registerFailure(accountId);
    throw lockedUntil ? lockedOut(lockedUntil) : error;
  }
  await SecureStore.deleteItemAsync(KEYS.throttle(accountId));
  return dek;
}

const invalidCredentials = () => new VaultError('INVALID_CREDENTIALS', 'Usuário ou senha incorretos.');

// ───────────────────────── embrulho da DEK ─────────────────────────

async function wrapWithPassword(dek: Uint8Array, accountId: string, password: string): Promise<WrappedKey> {
  const kdf = newKdfParams();
  const kek = await deriveKey(normalizeSecret(password), kdf, await readPepper());
  try {
    const aad = `prontomed:dek:password:v2:${accountId}`;
    return { kdf, wrapped: await sealBytes(dek, kek, aad), aad: 2 };
  } finally {
    wipe(kek);
  }
}

async function wrapWithRecoveryCode(dek: Uint8Array, accountId: string, code: string): Promise<WrappedKey> {
  const kdf = newKdfParams();
  const kek = await deriveKey(normalizeRecoveryCode(code), kdf);
  try {
    const aad = `prontomed:dek:recovery:v2:${accountId}`;
    return { kdf, wrapped: await sealBytes(dek, kek, aad), aad: 2 };
  } finally {
    wipe(kek);
  }
}

async function unwrapWithPassword(state: VaultState, account: Account, password: string) {
  const kek = await deriveKey(normalizeSecret(password), kdfOf(account.password), await readPepper());
  try {
    return await openSealed(
      account.password.wrapped,
      kek,
      passwordAad(account, account.password, state.legacyEmail),
    );
  } catch {
    return null;
  } finally {
    wipe(kek);
  }
}

async function unwrapWithRecoveryCode(account: Account, code: string) {
  const kek = await deriveKey(normalizeRecoveryCode(code), kdfOf(account.recovery));
  try {
    return await openSealed(account.recovery.wrapped, kek, recoveryAad(account, account.recovery));
  } catch {
    return null;
  } finally {
    wipe(kek);
  }
}

/** Abre a DEK com a senha da conta (com limite de tentativas). */
async function unlockDek(state: VaultState, accountId: string, password: string, error: VaultError) {
  const account = findAccount(state, accountId);
  if (!account) throw error;
  const dek = await unwrapOrFail(accountId, () => unwrapWithPassword(state, account, password), error);
  return { account, dek };
}

/** A senha precisa ser reembrulhada se usar KDF antiga ou o formato de usuário único. */
function needsUpgrade(state: VaultState, account: Account) {
  const wrap = account.password;
  return state.legacyEmail !== null || !isCurrentKdf(kdfOf(wrap)) || !('aad' in wrap && wrap.aad === 2);
}

// ───────────────────────── cadastro ─────────────────────────

type NewAccountInput = {
  name: string;
  profession: Profession;
  username: string;
  password: string;
  /** Conta gerada pelos botões de teste (src/dev). */
  isTest?: boolean;
};

/** Primeiro acesso: cria o banco e a primeira conta. */
export async function registerFirstAccount(input: NewAccountInput): Promise<SetupResult> {
  if (await isRegistered()) {
    throw new Error('Já existe uma equipe cadastrada neste aparelho.');
  }

  // Limpa restos de um cadastro interrompido.
  await deleteDatabaseIfExists();
  await cleanupLegacyKeys();

  await SecureStore.setItemAsync(KEYS.pepper, bytesToHex(randomBytes(KEY_LENGTH)));
  const dek = randomBytes(KEY_LENGTH);
  const recoveryCode = generateRecoveryCode();
  const id = randomUUID();
  const now = new Date().toISOString();

  let db: Database | null = null;
  try {
    db = await openEncryptedDatabase(dek);
    await insertProfessional(db, { id, name: input.name, profession: input.profession, createdBy: null });
    const account: Account = {
      id,
      username: normalizeUsername(input.username),
      name: input.name,
      profession: input.profession,
      password: await wrapWithPassword(dek, id, input.password),
      recovery: await wrapWithRecoveryCode(dek, id, recoveryCode),
      createdAt: now,
    };
    await writeMeta({ version: 3, accounts: [account], createdAt: now }); // ponto de confirmação
    return { db, account: summary(account), recoveryCode };
  } catch (error) {
    await db?.closeAsync().catch(() => {});
    await deleteDatabaseIfExists();
    throw error;
  } finally {
    wipe(dek);
  }
}

/**
 * Cadastra outro profissional. Exige a senha de quem está cadastrando (`creatorId`),
 * pois é preciso a DEK para criar a cópia protegida pela senha da nova conta.
 */
export async function createAccount(
  db: Database,
  creatorId: string,
  creatorPassword: string,
  input: NewAccountInput,
): Promise<{ account: AccountSummary; recoveryCode: string }> {
  const state = await requireState();
  const username = normalizeUsername(input.username);
  if (state.meta.accounts.some((a) => a.username === username)) {
    throw new VaultError('USERNAME_TAKEN', 'Este usuário já está em uso.');
  }

  const { dek } = await unlockDek(
    state,
    creatorId,
    creatorPassword,
    new VaultError('INVALID_CREDENTIALS', 'Sua senha está incorreta.'),
  );

  const id = randomUUID();
  const recoveryCode = generateRecoveryCode();
  try {
    await insertProfessional(db, {
      id,
      name: input.name,
      profession: input.profession,
      createdBy: creatorId,
      isTest: input.isTest,
    });
    try {
      const account: Account = {
        id,
        username,
        name: input.name,
        profession: input.profession,
        ...(input.isTest ? { isTest: true } : {}),
        password: await wrapWithPassword(dek, id, input.password),
        recovery: await wrapWithRecoveryCode(dek, id, recoveryCode),
        createdAt: new Date().toISOString(),
      };
      // Relê o estado para não sobrescrever uma conta criada nesse meio-tempo.
      const latest = await requireState();
      await writeMeta({ ...latest.meta, accounts: [...latest.meta.accounts, account] });
      return { account: summary(account), recoveryCode };
    } catch (error) {
      await deleteProfessional(db, id).catch(() => {});
      throw error;
    }
  } finally {
    wipe(dek);
  }
}

// ───────────────────────── login e senhas ─────────────────────────

export async function unlockWithPassword(accountId: string, password: string): Promise<UnlockResult> {
  const state = await requireState();
  if (findAccount(state, accountId)?.isTest && !TEST_ACCOUNTS_ALLOWED) throw invalidCredentials();
  const { account, dek } = await unlockDek(state, accountId, password, invalidCredentials());
  try {
    const db = await openEncryptedDatabase(dek);
    let current = account;
    if (needsUpgrade(state, account)) {
      try {
        current = await saveAccount(state, db, {
          ...account,
          password: await wrapWithPassword(dek, account.id, password),
        });
      } catch {
        // A atualização do formato é uma melhoria: se falhar, o login segue e tenta de novo depois.
      }
    }
    return { db, account: summary(current) };
  } finally {
    wipe(dek);
  }
}

/**
 * Redefine a senha da conta com o código de recuperação dela. O código usado é
 * descartado e um novo é gerado (deve ser mostrado ao usuário).
 */
export async function resetPasswordWithRecoveryCode(
  accountId: string,
  code: string,
  newPassword: string,
): Promise<SetupResult> {
  const state = await requireState();
  const account = findAccount(state, accountId);
  const error = new VaultError('INVALID_RECOVERY_CODE', 'Usuário ou código de recuperação incorretos.');
  if (!account || (account.isTest && !TEST_ACCOUNTS_ALLOWED)) throw error;
  const dek = await unwrapOrFail(accountId, () => unwrapWithRecoveryCode(account, code), error);
  try {
    await ensurePepper();
    const db = await openEncryptedDatabase(dek);
    const recoveryCode = generateRecoveryCode();
    const saved = await saveAccount(state, db, {
      ...account,
      password: await wrapWithPassword(dek, account.id, newPassword),
      recovery: await wrapWithRecoveryCode(dek, account.id, recoveryCode),
    });
    return { db, account: summary(saved), recoveryCode };
  } finally {
    wipe(dek);
  }
}

export async function changePassword(
  db: Database,
  accountId: string,
  currentPassword: string,
  newPassword: string,
) {
  const state = await requireState();
  const { account, dek } = await unlockDek(
    state,
    accountId,
    currentPassword,
    new VaultError('INVALID_CREDENTIALS', 'Senha atual incorreta.'),
  );
  try {
    await saveAccount(state, db, {
      ...account,
      password: await wrapWithPassword(dek, account.id, newPassword),
    });
  } finally {
    wipe(dek);
  }
}

/** Gera um novo código de recuperação para a conta; o anterior deixa de funcionar. */
export async function regenerateRecoveryCode(
  db: Database,
  accountId: string,
  password: string,
): Promise<string> {
  const state = await requireState();
  const { account, dek } = await unlockDek(
    state,
    accountId,
    password,
    new VaultError('INVALID_CREDENTIALS', 'Senha incorreta.'),
  );
  try {
    const recoveryCode = generateRecoveryCode();
    await saveAccount(state, db, {
      ...account,
      recovery: await wrapWithRecoveryCode(dek, account.id, recoveryCode),
    });
    return recoveryCode;
  } finally {
    wipe(dek);
  }
}
