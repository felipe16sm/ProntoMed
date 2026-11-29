import { useEffect, useState } from 'react';

import { getCommunity, listCommunities } from '@/db/community-repository';
import { listFamilies } from '@/db/family-repository';
import { useDatabase } from '@/security/vault-context';
import type { Community, CommunitySummary } from '@/types/community';
import type { FamilySummary } from '@/types/family';

import { useFocusCount } from './use-families';

const SEARCH_DEBOUNCE_MS = 200;

/** Comunidades com busca pelo nome; recarrega ao voltar ao foco. */
export function useCommunities(search = '') {
  const db = useDatabase();
  const focusCount = useFocusCount();
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [debounced, setDebounced] = useState(search);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    let active = true;
    listCommunities(db, { search: debounced })
      .then((items) => {
        if (!active) return;
        setCommunities(items);
        setError(null);
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar as comunidades.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, debounced, focusCount]);

  return { communities, loading, error, searching: debounced.trim().length > 0 };
}

/** Comunidade e suas famílias: `community` é `undefined` enquanto carrega e `null` se não existir. */
export function useCommunity(id: string) {
  const db = useDatabase();
  const focusCount = useFocusCount();
  const [community, setCommunity] = useState<Community | null | undefined>(undefined);
  const [families, setFamilies] = useState<FamilySummary[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([getCommunity(db, id), listFamilies(db, { communityId: id })])
      .then(([c, f]) => {
        if (!active) return;
        setCommunity(c);
        setFamilies(f);
      })
      .catch(() => {
        if (active) setCommunity(null);
      });
    return () => {
      active = false;
    };
  }, [db, id, focusCount]);

  return { community, families };
}
