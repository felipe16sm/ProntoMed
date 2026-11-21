import { router, useLocalSearchParams } from 'expo-router';

import { ConsultationForm } from '@/components/consultations/consultation-form';
import { createConsultation } from '@/db/consultation-repository';
import { usePatient } from '@/hooks/use-patient';
import { useDatabase } from '@/security/vault-context';
import { emptyConsultationForm } from '@/validation/consultation';

export default function NovaConsultaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const patient = usePatient(id);

  return (
    <ConsultationForm
      initialValues={emptyConsultationForm()}
      patientName={patient?.name}
      birthDate={patient?.birthDate}
      submitLabel="Salvar consulta"
      onSubmit={async (data) => {
        await createConsultation(db, id, data);
        router.back(); // o histórico recarrega ao voltar ao foco
      }}
    />
  );
}
