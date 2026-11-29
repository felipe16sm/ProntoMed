import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { countPatients, listPatients } from '@/db/patient-repository';
import { useDatabase } from '@/security/vault-context';
import type { PatientListItem } from '@/types/patient';

const SEARCH_DEBOUNCE_MS = 200;

/**
 * Lista de pacientes com busca por nome e, opcionalmente, só os de um profissional
 * (`professionalId`: cadastrados ou atendidos por ele; `null` = todos).
 * Recarrega sempre que a tela volta ao foco (ex.: depois de cadastrar um paciente).
 */
export function usePatients(search: string, professionalId: string | null = null) {
  const db = useDatabase();
  const [patients, setPatients] = useState<PatientListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [debounced, setDebounced] = useState(search);
  const [focusCount, setFocusCount] = useState(0);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      setFocusCount((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let active = true;
    Promise.all([listPatients(db, { search: debounced, professionalId }), countPatients(db)])
      .then(([items, count]) => {
        if (!active) return;
        setPatients(items);
        setTotal(count);
        setError(null);
      })
      .catch(() => {
        // Não registrar detalhes: a mensagem de erro do SQLite pode conter dados digitados.
        if (active) setError('Não foi possível carregar os pacientes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, debounced, professionalId, focusCount]);

  return { patients, total, loading, error, searching: debounced.trim().length > 0 };
}
