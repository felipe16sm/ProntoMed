import { useEffect, useState } from 'react';

import { getMedico, type Medico } from '@/db/medico-repository';
import { useDatabase } from '@/security/vault-context';

/** Dados do médico cadastrado (null enquanto carrega). */
export function useMedico(): Medico | null {
  const db = useDatabase();
  const [medico, setMedico] = useState<Medico | null>(null);

  useEffect(() => {
    let active = true;
    getMedico(db).then((m) => {
      if (active) setMedico(m);
    });
    return () => {
      active = false;
    };
  }, [db]);

  return medico;
}
