import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getFamily, listCommunities, listFamilies, listFamilyMembers } from '@/db/family-repository';
import { useDatabase } from '@/security/vault-context';
import type { Family, FamilySummary } from '@/types/family';
import type { PatientListItem } from '@/types/patient';

const SEARCH_DEBOUNCE_MS = 200;

/** Recarrega quando a tela volta ao foco (ex.: depois de um cadastro). */
function useFocusCount() {
  const [count, setCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setCount((n) => n + 1);
    }, []),
  );
  return count;
}

/** Famílias com busca por identificador ou comunidade. */
export function useFamilies(search: string) {
  const db = useDatabase();
  const focusCount = useFocusCount();
  const [families, setFamilies] = useState<FamilySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [debounced, setDebounced] = useState(search);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let active = true;
    listFamilies(db, { search: debounced })
      .then((items) => {
        if (!active) return;
        setFamilies(items);
        setError(null);
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar as famílias.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, debounced, focusCount]);

  return { families, loading, error, searching: debounced.trim().length > 0 };
}

/** Família e seus membros: `family` é `undefined` enquanto carrega e `null` se não existir. */
export function useFamily(id: string) {
  const db = useDatabase();
  const focusCount = useFocusCount();
  const [family, setFamily] = useState<Family | null | undefined>(undefined);
  const [members, setMembers] = useState<PatientListItem[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([getFamily(db, id), listFamilyMembers(db, id)])
      .then(([f, m]) => {
        if (!active) return;
        setFamily(f);
        setMembers(m);
      })
      .catch(() => {
        if (active) setFamily(null);
      });
    return () => {
      active = false;
    };
  }, [db, id, focusCount]);

  return { family, members };
}

/** Comunidades já cadastradas (para sugestões). */
export function useCommunities(): string[] {
  const db = useDatabase();
  const [communities, setCommunities] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    listCommunities(db).then((items) => {
      if (active) setCommunities(items);
    });
    return () => {
      active = false;
    };
  }, [db]);
  return communities;
}
