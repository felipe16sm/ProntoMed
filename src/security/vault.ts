/**
 * Cofre de chaves do ProntoMed.
 *
 * Hierarquia:
 *   DEK (256 bits aleatórios) → chave do banco SQLCipher
 *     ├─ embrulhada com KEK_senha = Argon2id(senha, salt, secret = pepper)  [meta.password]
 *     ├─ embrulhada com KEK_rec   = Argon2id(código de recuperação, salt)   [meta.recovery]
 *     └─ cópia no SecureStore com requireAuthentication (biometria)         [BIOMETRIC_DEK]
 *
 * - Cadastros anteriores usavam PBKDF2-SHA256 (600 mil iterações). Eles continuam sendo lidos
 *   e a senha é migrada para Argon2id automaticamente no próximo login bem-sucedido.
 * - O pepper fica no SecureStore (Android Keystore) e nunca sai do aparelho.
 * - A KEK do código de recuperação não usa o pepper (o código tem 120 bits de entropia),
 *   para permitir restaurar um backup exportado em outro aparelho no futuro.
 * - A senha nunca é armazenada: a verificação é o próprio sucesso do AES-GCM.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { deleteDatabaseIfExists, openEncryptedDatabase, type Database } from '@/db/database';
import { createMedico } from '@/db/medico-repository';

import { KEY_LENGTH, openSealed, randomBytes, sealBytes } from './crypto';
import { bytesToHex, hexToBytes, wipe } from './encoding';
import { deriveKey, isCurrentKdf, newKdfParams, type KdfParams } from './kdf';
import { generateRecoveryCode, normalizeRecoveryCode } from './recovery-code';
import { normalizeEmail, normalizeSecret } from './validation';

const MAX_FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30_000;
const MAX_LOCKOUT_MS = 15 * 60_000;

const KEYS = {
  meta: 'prontomed.vault.v1.meta',
  pepper: 'prontomed.vault.v1.pepper',
  biometricDek: 'prontomed.vault.v1.biometric-dek',
  biometricEnabled: 'prontomed.vault.v1.biometric-enabled',
  throttle: 'prontomed.vault.v1.throttle',
} as const;

type WrappedKey = { kdf: KdfParams; wrapped: string };
/** Formato gravado antes do Argon2id: PBKDF2-SHA256 implícito. */
type LegacyWrappedKey = { iterations: number; salt: string; wrapped: string };

type VaultMeta = {
  version: 1 | 2;
  email: string;
  password: WrappedKey | LegacyWrappedKey;
  recovery: WrappedKey | LegacyWrappedKey;
  createdAt: string;
};

function kdfOf(key: WrappedKey | LegacyWrappedKey): KdfParams {
  return 'kdf' in key
    ? key.kdf
    : { alg: 'pbkdf2-sha256', salt: key.salt, iterations: key.iterations };
}

type Throttle = { failures: number; lockedUntil: number };

export type VaultErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'INVALID_RECOVERY_CODE'
  | 'LOCKED_OUT'
  | 'NOT_REGISTERED'
  | 'BIOMETRIC_UNAVAILABLE'
  | 'BIOMETRIC_INVALIDATED'
  | 'BIOMETRIC_FAILED';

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

export type UnlockResult = { db: Database; email: string };
/** Resultado de fluxos que geram um novo código de recuperação. A DEK fica disponível para ativar a biometria. */
export type SetupResult = UnlockResult & { recoveryCode: string; dek: Uint8Array };

const passwordAad = (email: string) => `prontomed:dek:password:v1:${email}`;
const RECOVERY_AAD = 'prontomed:dek:recovery:v1';

// ───────────────────────── armazenamento ─────────────────────────

async function readMeta(): Promise<VaultMeta | null> {
  const raw = await SecureStore.getItemAsync(KEYS.meta);
  return raw ? (JSON.parse(raw) as VaultMeta) : null;
}

async function requireMeta(): Promise<VaultMeta> {
  const meta = await readMeta();
  if (!meta) throw new VaultError('NOT_REGISTERED', 'Nenhum usuário cadastrado neste aparelho.');
  return meta;
}

/** Gravar o meta em uma única chave torna cada atualização atômica. */
async function writeMeta(meta: VaultMeta) {
  await SecureStore.setItemAsync(KEYS.meta, JSON.stringify(meta));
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

export async function getRegisteredEmail(): Promise<string | null> {
  return (await readMeta())?.email ?? null;
}

// ───────────────────────── limitação de tentativas ─────────────────────────

async function readThrottle(): Promise<Throttle> {
  const raw = await SecureStore.getItemAsync(KEYS.throttle);
  return raw ? (JSON.parse(raw) as Throttle) : { failures: 0, lockedUntil: 0 };
}

export async function getLockoutUntil(): Promise<number | null> {
  const { lockedUntil } = await readThrottle();
  return lockedUntil > Date.now() ? lockedUntil : null;
}

async function assertNotLockedOut() {
  const until = await getLockoutUntil();
  if (until) {
    throw new VaultError('LOCKED_OUT', 'Muitas tentativas incorretas. Aguarde para tentar novamente.', until);
  }
}

async function registerFailure(): Promise<number | null> {
  const t = await readThrottle();
  t.failures += 1;
  if (t.failures >= MAX_FREE_ATTEMPTS) {
    const exp = t.failures - MAX_FREE_ATTEMPTS;
    t.lockedUntil = Date.now() + Math.min(BASE_LOCKOUT_MS * 2 ** exp, MAX_LOCKOUT_MS);
  }
  await SecureStore.setItemAsync(KEYS.throttle, JSON.stringify(t));
  return t.lockedUntil > Date.now() ? t.lockedUntil : null;
}

async function resetThrottle() {
  await SecureStore.deleteItemAsync(KEYS.throttle);
}

// ───────────────────────── embrulho da DEK ─────────────────────────

async function wrapWithPassword(dek: Uint8Array, email: string, password: string): Promise<WrappedKey> {
  const kdf = newKdfParams();
  const kek = await deriveKey(normalizeSecret(password), kdf, await readPepper());
  try {
    return { kdf, wrapped: await sealBytes(dek, kek, passwordAad(email)) };
  } finally {
    wipe(kek);
  }
}

async function unwrapWithPassword(meta: VaultMeta, email: string, password: string) {
  const kek = await deriveKey(normalizeSecret(password), kdfOf(meta.password), await readPepper());
  try {
    // O e-mail faz parte do AAD: e-mail errado falha exatamente como senha errada.
    return await openSealed(meta.password.wrapped, kek, passwordAad(email));
  } catch {
    return null;
  } finally {
    wipe(kek);
  }
}

async function wrapWithRecoveryCode(dek: Uint8Array, code: string): Promise<WrappedKey> {
  const kdf = newKdfParams();
  const kek = await deriveKey(normalizeRecoveryCode(code), kdf);
  try {
    return { kdf, wrapped: await sealBytes(dek, kek, RECOVERY_AAD) };
  } finally {
    wipe(kek);
  }
}

async function unwrapWithRecoveryCode(meta: VaultMeta, code: string) {
  const kek = await deriveKey(normalizeRecoveryCode(code), kdfOf(meta.recovery));
  try {
    return await openSealed(meta.recovery.wrapped, kek, RECOVERY_AAD);
  } catch {
    return null;
  } finally {
    wipe(kek);
  }
}

async function unwrapOrFail(unwrap: () => Promise<Uint8Array | null>, error: VaultError) {
  await assertNotLockedOut();
  const dek = await unwrap();
  if (!dek || dek.length !== KEY_LENGTH) {
    const until = await registerFailure();
    if (until) {
      throw new VaultError('LOCKED_OUT', 'Muitas tentativas incorretas. Aguarde para tentar novamente.', until);
    }
    throw error;
  }
  await resetThrottle();
  return dek;
}

const invalidCredentials = () => new VaultError('INVALID_CREDENTIALS', 'Senha incorreta.');

/**
 * Abre a DEK com a senha. Se a senha ainda estiver protegida por uma KDF antiga (PBKDF2),
 * reembrulha com Argon2id e devolve o meta atualizado.
 */
async function unwrapPasswordOrFail(
  meta: VaultMeta,
  email: string,
  password: string,
  error: VaultError,
): Promise<{ dek: Uint8Array; meta: VaultMeta }> {
  const dek = await unwrapOrFail(() => unwrapWithPassword(meta, email, password), error);
  if (isCurrentKdf(kdfOf(meta.password))) return { dek, meta };
  try {
    const upgraded: VaultMeta = {
      ...meta,
      version: 2,
      password: await wrapWithPassword(dek, meta.email, password),
    };
    await writeMeta(upgraded);
    return { dek, meta: upgraded };
  } catch {
    // A migração é uma melhoria: se falhar, o login segue com o formato antigo.
    return { dek, meta };
  }
}

// ───────────────────────── cadastro e desbloqueio ─────────────────────────

export async function register(input: {
  nome: string;
  email: string;
  password: string;
}): Promise<SetupResult> {
  if (await isRegistered()) {
    throw new Error('Já existe um usuário cadastrado neste aparelho.');
  }

  const email = normalizeEmail(input.email);

  // Limpa restos de um cadastro interrompido.
  await deleteDatabaseIfExists();
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.biometricDek),
    SecureStore.deleteItemAsync(KEYS.biometricEnabled),
    SecureStore.deleteItemAsync(KEYS.throttle),
  ]);

  await SecureStore.setItemAsync(KEYS.pepper, bytesToHex(randomBytes(KEY_LENGTH)));
  const dek = randomBytes(KEY_LENGTH);
  const recoveryCode = generateRecoveryCode();

  let db: Database | null = null;
  try {
    db = await openEncryptedDatabase(dek);
    await createMedico(db, { nome: input.nome.trim(), email });
    const meta: VaultMeta = {
      version: 2,
      email,
      password: await wrapWithPassword(dek, email, input.password),
      recovery: await wrapWithRecoveryCode(dek, recoveryCode),
      createdAt: new Date().toISOString(),
    };
    await writeMeta(meta); // ponto de confirmação do cadastro
  } catch (error) {
    await db?.closeAsync().catch(() => {});
    await deleteDatabaseIfExists();
    throw error;
  }

  return { db, email, recoveryCode, dek };
}

/** App de usuário único: o e-mail (que compõe o AAD) vem do cadastro; só a senha é pedida. */
export async function unlockWithPassword(password: string): Promise<UnlockResult> {
  const stored = await requireMeta();
  const { dek, meta } = await unwrapPasswordOrFail(stored, stored.email, password, invalidCredentials());
  try {
    return { db: await openEncryptedDatabase(dek), email: meta.email };
  } finally {
    wipe(dek);
  }
}

/**
 * Redefine a senha usando o código de recuperação. O código usado é descartado
 * e um novo é gerado (deve ser mostrado ao usuário).
 */
export async function resetPasswordWithRecoveryCode(
  code: string,
  newPassword: string,
): Promise<SetupResult> {
  const meta = await requireMeta();
  const dek = await unwrapOrFail(
    () => unwrapWithRecoveryCode(meta, code),
    new VaultError('INVALID_RECOVERY_CODE', 'Código de recuperação incorreto.'),
  );
  const recoveryCode = generateRecoveryCode();
  await ensurePepper();
  await writeMeta({
    ...meta,
    version: 2,
    password: await wrapWithPassword(dek, meta.email, newPassword),
    recovery: await wrapWithRecoveryCode(dek, recoveryCode),
  });
  return { db: await openEncryptedDatabase(dek), email: meta.email, recoveryCode, dek };
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const stored = await requireMeta();
  const { dek, meta } = await unwrapPasswordOrFail(
    stored,
    stored.email,
    currentPassword,
    new VaultError('INVALID_CREDENTIALS', 'Senha atual incorreta.'),
  );
  try {
    await writeMeta({ ...meta, version: 2, password: await wrapWithPassword(dek, meta.email, newPassword) });
  } finally {
    wipe(dek);
  }
}

/** Gera um novo código de recuperação; o anterior deixa de funcionar. */
export async function regenerateRecoveryCode(password: string): Promise<string> {
  const stored = await requireMeta();
  const { dek, meta } = await unwrapPasswordOrFail(
    stored,
    stored.email,
    password,
    new VaultError('INVALID_CREDENTIALS', 'Senha incorreta.'),
  );
  try {
    const recoveryCode = generateRecoveryCode();
    await writeMeta({ ...meta, recovery: await wrapWithRecoveryCode(dek, recoveryCode) });
    return recoveryCode;
  } finally {
    wipe(dek);
  }
}

// ───────────────────────── biometria ─────────────────────────

export async function isBiometricsEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEYS.biometricEnabled)) === '1';
}

/** Biometria forte (Classe 3) cadastrada e utilizável pelo Keystore. */
export async function isBiometricsAvailable(): Promise<boolean> {
  const [hasHardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hasHardware && enrolled && SecureStore.canUseBiometricAuthentication();
}

/**
 * Guarda uma cópia da DEK protegida por uma chave do Keystore que exige biometria
 * (setUserAuthenticationRequired). O Android pede a biometria já na gravação.
 */
export async function enableBiometrics(dek: Uint8Array) {
  if (!(await isBiometricsAvailable())) {
    throw new VaultError(
      'BIOMETRIC_UNAVAILABLE',
      'Nenhuma biometria forte cadastrada neste aparelho. Cadastre uma digital nas configurações do Android.',
    );
  }
  await SecureStore.setItemAsync(KEYS.biometricDek, bytesToHex(dek), {
    requireAuthentication: true,
    authenticationPrompt: 'Confirme sua biometria para ativar o desbloqueio',
  });
  await SecureStore.setItemAsync(KEYS.biometricEnabled, '1');
}

export async function enableBiometricsWithPassword(password: string) {
  const stored = await requireMeta();
  const { dek } = await unwrapPasswordOrFail(
    stored,
    stored.email,
    password,
    new VaultError('INVALID_CREDENTIALS', 'Senha incorreta.'),
  );
  try {
    await enableBiometrics(dek);
  } finally {
    wipe(dek);
  }
}

export async function disableBiometrics() {
  await SecureStore.deleteItemAsync(KEYS.biometricEnabled);
  await SecureStore.deleteItemAsync(KEYS.biometricDek, { requireAuthentication: true });
}

export async function unlockWithBiometrics(): Promise<UnlockResult> {
  const meta = await requireMeta();
  let hex: string | null;
  try {
    hex = await SecureStore.getItemAsync(KEYS.biometricDek, {
      requireAuthentication: true,
      authenticationPrompt: 'Desbloquear o ProntoMed',
    });
  } catch (error) {
    throw new VaultError(
      'BIOMETRIC_FAILED',
      `Biometria não confirmada. Entre com sua senha. (${error instanceof Error ? error.message : error})`,
    );
  }
  if (!hex) {
    // O Android invalida a chave quando a biometria do aparelho muda (ex.: nova digital).
    await disableBiometrics();
    throw new VaultError(
      'BIOMETRIC_INVALIDATED',
      'A biometria do aparelho foi alterada. Entre com sua senha e ative a biometria novamente.',
    );
  }
  const dek = hexToBytes(hex);
  try {
    return { db: await openEncryptedDatabase(dek), email: meta.email };
  } finally {
    wipe(dek);
  }
}
