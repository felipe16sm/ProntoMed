import { useCallback, useEffect, useState } from 'react';

import { VaultError, getLockoutUntil } from '@/security/vault';

type Lock = { accountId: string; until: number };

/**
 * Acompanha o bloqueio temporário por tentativas incorretas de uma conta
 * e expõe os segundos restantes.
 */
export function useLockout(accountId: string | null) {
  const [lock, setLock] = useState<Lock | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    if (accountId) {
      getLockoutUntil(accountId).then((until) => {
        if (active && until) setLock({ accountId, until });
      });
    }
    return () => {
      active = false;
    };
  }, [accountId]);

  // Só considera o bloqueio da conta selecionada no momento.
  const until = lock && lock.accountId === accountId ? lock.until : null;

  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);

  /** Se o erro for de bloqueio, registra o prazo. */
  const handleError = useCallback(
    (error: unknown) => {
      if (accountId && error instanceof VaultError && error.code === 'LOCKED_OUT' && error.retryAt) {
        setNow(Date.now());
        setLock({ accountId, until: error.retryAt });
      }
    },
    [accountId],
  );

  const secondsLeft = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  return { locked: secondsLeft > 0, secondsLeft, handleError };
}

export function formatWait(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} min ${s.toString().padStart(2, '0')} s` : `${s} s`;
}
