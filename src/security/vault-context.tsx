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

import { wipe } from './encoding';
import * as vault from './vault';

/** Tempo em segundo plano após o qual o app é bloqueado. */
const AUTO_LOCK_MS = 2 * 60_000;

export type VaultStatus = 'loading' | 'unregistered' | 'locked' | 'recovery-code' | 'unlocked';

type VaultContextValue = {
  status: VaultStatus;
  db: Database | null;
  email: string | null;
  /** Código de recuperação a ser exibido (somente no status 'recovery-code'). */
  pendingRecoveryCode: string | null;
  biometricsEnabled: boolean;
  register: (input: { nome: string; email: string; password: string }) => Promise<void>;
  unlockWithPassword: (email: string, password: string) => Promise<void>;
  unlockWithBiometrics: () => Promise<void>;
  resetPasswordWithRecoveryCode: (code: string, newPassword: string) => Promise<void>;
  acknowledgeRecoveryCode: (options: { enableBiometrics: boolean }) => Promise<void>;
  refreshBiometrics: () => Promise<void>;
  lock: () => Promise<void>;
};

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [db, setDb] = useState<Database | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [biometricsEnabled, setBiometricsEnabled] = useState(false);

  // A DEK só é mantida (fora do estado React) enquanto o código de recuperação está na tela,
  // para permitir ativar a biometria sem pedir a senha de novo.
  const pendingDek = useRef<Uint8Array | null>(null);
  const dbRef = useRef<Database | null>(null);
  const statusRef = useRef<VaultStatus>('loading');
  const backgroundSince = useRef<number | null>(null);

  const transition = useCallback((next: VaultStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const refreshBiometrics = useCallback(async () => {
    setBiometricsEnabled(await vault.isBiometricsEnabled());
  }, []);

  const openSession = useCallback(
    (result: vault.UnlockResult) => {
      dbRef.current = result.db;
      setDb(result.db);
      setEmail(result.email);
    },
    [],
  );

  const lock = useCallback(async () => {
    wipe(pendingDek.current);
    pendingDek.current = null;
    setPendingRecoveryCode(null);
    const current = dbRef.current;
    dbRef.current = null;
    setDb(null);
    transition((await vault.isRegistered()) ? 'locked' : 'unregistered');
    await current?.closeAsync().catch(() => {});
  }, [transition]);

  useEffect(() => {
    (async () => {
      const [registered] = await Promise.all([vault.isRegistered(), refreshBiometrics()]);
      if (registered) setEmail(await vault.getRegisteredEmail());
      transition(registered ? 'locked' : 'unregistered');
    })();
  }, [refreshBiometrics, transition]);

  // Bloqueio automático após um período em segundo plano.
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
    (result: vault.SetupResult) => {
      openSession(result);
      pendingDek.current = result.dek;
      setPendingRecoveryCode(result.recoveryCode);
      transition('recovery-code');
    },
    [openSession, transition],
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      db,
      email,
      pendingRecoveryCode,
      biometricsEnabled,
      refreshBiometrics,
      lock,
      register: async (input) => {
        startRecoveryCodeStep(await vault.register(input));
      },
      unlockWithPassword: async (inputEmail, password) => {
        openSession(await vault.unlockWithPassword(inputEmail, password));
        transition('unlocked');
      },
      unlockWithBiometrics: async () => {
        try {
          openSession(await vault.unlockWithBiometrics());
          transition('unlocked');
        } finally {
          await refreshBiometrics();
        }
      },
      resetPasswordWithRecoveryCode: async (code, newPassword) => {
        startRecoveryCodeStep(await vault.resetPasswordWithRecoveryCode(code, newPassword));
      },
      acknowledgeRecoveryCode: async ({ enableBiometrics }) => {
        const dek = pendingDek.current;
        if (enableBiometrics && dek) {
          // Se falhar (ex.: prompt cancelado), o erro sobe e o usuário continua na tela.
          await vault.enableBiometrics(dek);
          await refreshBiometrics();
        }
        wipe(dek);
        pendingDek.current = null;
        setPendingRecoveryCode(null);
        transition('unlocked');
      },
    }),
    [
      status,
      db,
      email,
      pendingRecoveryCode,
      biometricsEnabled,
      refreshBiometrics,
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
