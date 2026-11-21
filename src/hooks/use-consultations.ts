import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getConsultationById, listConsultations } from '@/db/consultation-repository';
import { useDatabase } from '@/security/vault-context';
import type { Consultation, ConsultationListItem } from '@/types/consultation';

/** Consultas do paciente; recarrega ao voltar ao foco (ex.: depois de cadastrar uma). */
export function useConsultations(patientId: string) {
  const db = useDatabase();
  const [consultations, setConsultations] = useState<ConsultationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [focusCount, setFocusCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusCount((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let active = true;
    listConsultations(db, patientId)
      .then((items) => {
        if (!active) return;
        setConsultations(items);
        setError(null);
      })
      .catch(() => {
        // Sem log: a mensagem do SQLite pode conter dados clínicos.
        if (active) setError('Não foi possível carregar as consultas.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, patientId, focusCount]);

  return { consultations, loading, error };
}

/** Uma consulta pelo id: `undefined` enquanto carrega, `null` se não existir. */
export function useConsultation(id: string | undefined): Consultation | null | undefined {
  const db = useDatabase();
  const [consultation, setConsultation] = useState<Consultation | null | undefined>(undefined);
  const [focusCount, setFocusCount] = useState(0);

  // Recarrega ao voltar ao foco (ex.: depois de editar a consulta).
  useFocusEffect(
    useCallback(() => {
      setFocusCount((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    if (!id) return;
    let active = true;
    getConsultationById(db, id)
      .then((c) => {
        if (active) setConsultation(c);
      })
      .catch(() => {
        if (active) setConsultation(null);
      });
    return () => {
      active = false;
    };
  }, [db, id, focusCount]);

  return id ? consultation : null;
}
