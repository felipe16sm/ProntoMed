import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { ConsultationForm } from '@/components/consultations/consultation-form';
import { Spacing } from '@/constants/theme';
import { createConsultation } from '@/db/consultation-repository';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import { emptyConsultationForm } from '@/validation/consultation';

export default function NovaConsultaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const theme = useTheme();
  const account = useCurrentAccount();
  const patient = usePatient(id);

  // Espera o paciente para já trazer as comorbidades e medicações atuais.
  if (patient === undefined) {
    return <ActivityIndicator style={{ marginTop: Spacing.six }} color={theme.primary} />;
  }

  return (
    <ConsultationForm
      initialValues={emptyConsultationForm(patient)}
      patientName={patient?.name}
      birthDate={patient?.birthDate}
      submitLabel="Salvar consulta"
      healthHint="Vêm do cadastro do paciente. Confira e atualize: ao salvar, o cadastro também é atualizado."
      onSubmit={async (data) => {
        await createConsultation(db, id, account.id, data);
        router.back(); // o histórico recarrega ao voltar ao foco
      }}
    />
  );
}
