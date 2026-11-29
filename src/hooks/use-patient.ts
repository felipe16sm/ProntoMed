import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getPatientById } from '@/db/patient-repository';
import { useDatabase } from '@/security/vault-context';
import type { Patient } from '@/types/patient';

/**
 * Paciente pelo id: `undefined` enquanto carrega, `null` se não existir.
 * Recarrega ao voltar ao foco (ex.: depois de editar o paciente ou registrar uma consulta).
 */
export function usePatient(id: string | undefined): Patient | null | undefined {
  const db = useDatabase();
  const [patient, setPatient] = useState<Patient | null | undefined>(undefined);
  const [focusCount, setFocusCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusCount((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    if (!id) return;
    let active = true;
    getPatientById(db, id)
      .then((p) => {
        if (active) setPatient(p);
      })
      .catch(() => {
        if (active) setPatient(null);
      });
    return () => {
      active = false;
    };
  }, [db, id, focusCount]);

  return id ? patient : null;
}
