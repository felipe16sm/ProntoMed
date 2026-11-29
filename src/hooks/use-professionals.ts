import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getProfessional, listProfessionals } from '@/db/professional-repository';
import { useDatabase } from '@/security/vault-context';
import type { Professional } from '@/types/professional';

/** Equipe cadastrada; recarrega ao voltar ao foco (ex.: depois de cadastrar alguém). */
export function useProfessionals() {
  const db = useDatabase();
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [focusCount, setFocusCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusCount((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let active = true;
    listProfessionals(db)
      .then((items) => {
        if (active) setProfessionals(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, focusCount]);

  return { professionals, loading };
}

/** Um profissional pelo id, com `reload` para atualizar após uma alteração. */
export function useProfessional(id: string | null) {
  const db = useDatabase();
  const [professional, setProfessional] = useState<Professional | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getProfessional(db, id).then((p) => {
      if (active) setProfessional(p);
    });
    return () => {
      active = false;
    };
  }, [db, id, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { professional, reload };
}
