import { useCallback, useEffect, useState } from 'react';

import { VaultError, getLockoutUntil } from '@/security/vault';

/** Acompanha o bloqueio temporário por tentativas incorretas e expõe os segundos restantes. */
export function useLockout() {
  const [until, setUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    getLockoutUntil().then(setUntil);
  }, []);

  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) setUntil(null);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);

  /** Se o erro for de bloqueio, registra o prazo. */
  const handleError = useCallback((error: unknown) => {
    if (error instanceof VaultError && error.code === 'LOCKED_OUT' && error.retryAt) {
      setNow(Date.now());
      setUntil(error.retryAt);
    }
  }, []);

  const secondsLeft = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  return { locked: secondsLeft > 0, secondsLeft, handleError };
}

export function formatWait(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m} min ${s.toString().padStart(2, '0')} s` : `${s} s`;
}
