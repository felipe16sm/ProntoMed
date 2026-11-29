import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import type { Database } from '@/db/database';
import type { AccountSummary, Profession } from '@/types/professional';

import * as vault from './vault';

/** Tempo em segundo plano após o qual a sessão é encerrada. */
const AUTO_LOCK_MS = 2 * 60_000;

/** Tempo para as telas protegidas desmontarem antes de limpar a sessão ao sair. */
const SESSION_TEARDOWN_DELAY_MS = 500;

export type VaultStatus = 'loading' | 'unregistered' | 'locked' | 'recovery-code' | 'unlocked';

type NewAccount = { name: string; profession: Profession; username: string; password: string };

type VaultContextValue = {
  status: VaultStatus;
  db: Database | null;
  /** Profissional logado (null fora de uma sessão). */
  account: AccountSummary | null;
  /** Contas cadastradas, para o autocompletar do login. */
  accounts: AccountSummary[];
  /** Código de recuperação a ser exibido (somente no status 'recovery-code'). */
  pendingRecoveryCode: string | null;
  registerFirstAccount: (input: NewAccount) => Promise<void>;
  unlockWithPassword: (accountId: string, password: string) => Promise<void>;
  resetPasswordWithRecoveryCode: (accountId: string, code: string, newPassword: string) => Promise<void>;
  acknowledgeRecoveryCode: () => void;
  /** Recarrega a lista de contas (ex.: depois de cadastrar um profissional). */
  refreshAccounts: () => Promise<void>;
  /** Encerra a sessão e volta ao login. */
  lock: () => Promise<void>;
};

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [db, setDb] = useState<Database | null>(null);
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);

  const dbRef = useRef<Database | null>(null);
  const statusRef = useRef<VaultStatus>('loading');
  const backgroundSince = useRef<number | null>(null);

  const transition = useCallback((next: VaultStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const refreshAccounts = useCallback(async () => {
    setAccounts(await vault.listAccounts());
  }, []);

  // Identifica a sessão atual, para que uma limpeza atrasada não apague uma sessão nova.
  const sessionRef = useRef(0);

  const openSession = useCallback((result: vault.UnlockResult) => {
    sessionRef.current += 1;
    dbRef.current = result.db;
    setDb(result.db);
    setAccount(result.account);
  }, []);

  const lock = useCallback(async () => {
    const current = dbRef.current;
    const session = sessionRef.current;
    dbRef.current = null;
    setPendingRecoveryCode(null);
    await refreshAccounts();

    // 1º sai das telas protegidas (volta ao login)...
    transition((await vault.isRegistered()) ? 'locked' : 'unregistered');

    // ...e só depois que elas desmontarem limpa a sessão e fecha o banco. Limpar antes faria as
    // telas ainda montadas renderizarem sem profissional/banco (useCurrentAccount/useDatabase).
    setTimeout(() => {
      if (sessionRef.current !== session) return; // já houve um novo login
      setDb(null);
      setAccount(null);
      void current?.closeAsync().catch(() => {});
    }, SESSION_TEARDOWN_DELAY_MS);
  }, [refreshAccounts, transition]);

  useEffect(() => {
    (async () => {
      await vault.cleanupLegacyKeys();
      const registered = await vault.isRegistered();
      await refreshAccounts();
      transition(registered ? 'locked' : 'unregistered');
    })();
  }, [refreshAccounts, transition]);

  // Encerra a sessão após um período em segundo plano.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundSince.current = Date.now();
      } else if (state === 'active') {
        const since = backgroundSince.current;
        backgroundSince.current = null;
        const sensitive = statusRef.current === 'unlocked' || statusRef.current === 'recovery-code';
        if (since !== null && sensitive && Date.now() - since >= AUTO_LOCK_MS) {
          void lock();
        }
      }
    });
    return () => sub.remove();
  }, [lock]);

  const startRecoveryCodeStep = useCallback(
    async (result: vault.SetupResult) => {
      openSession(result);
      setPendingRecoveryCode(result.recoveryCode);
      await refreshAccounts();
      transition('recovery-code');
    },
    [openSession, refreshAccounts, transition],
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      db,
      account,
      accounts,
      pendingRecoveryCode,
      refreshAccounts,
      lock,
      registerFirstAccount: async (input) => {
        await startRecoveryCodeStep(await vault.registerFirstAccount(input));
      },
      unlockWithPassword: async (accountId, password) => {
        openSession(await vault.unlockWithPassword(accountId, password));
        await refreshAccounts(); // nome/área podem ter sido atualizados na migração
        transition('unlocked');
      },
      resetPasswordWithRecoveryCode: async (accountId, code, newPassword) => {
        await startRecoveryCodeStep(
          await vault.resetPasswordWithRecoveryCode(accountId, code, newPassword),
        );
      },
      acknowledgeRecoveryCode: () => {
        setPendingRecoveryCode(null);
        transition('unlocked');
      },
    }),
    [
      status,
      db,
      account,
      accounts,
      pendingRecoveryCode,
      refreshAccounts,
      lock,
      openSession,
      startRecoveryCodeStep,
      transition,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault deve ser usado dentro de <VaultProvider>.');
  return ctx;
}

/** Banco aberto. Só deve ser usado em telas protegidas (status 'unlocked'). */
export function useDatabase(): Database {
  const { db } = useVault();
  if (!db) throw new Error('Banco de dados bloqueado.');
  return db;
}

/** Profissional logado. Só deve ser usado em telas protegidas. */
export function useCurrentAccount(): AccountSummary {
  const { account } = useVault();
  if (!account) throw new Error('Nenhum profissional logado.');
  return account;
}
