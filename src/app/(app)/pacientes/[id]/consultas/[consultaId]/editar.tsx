import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ConsultationForm } from '@/components/consultations/consultation-form';
import { ErrorText } from '@/components/form';
import { Spacing } from '@/constants/theme';
import { updateConsultation } from '@/db/consultation-repository';
import { useConsultation } from '@/hooks/use-consultations';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import { consultationToFormValues } from '@/validation/consultation';

export default function EditarConsultaScreen() {
  const { id, consultaId } = useLocalSearchParams<{ id: string; consultaId: string }>();
  const db = useDatabase();
  const account = useCurrentAccount();
  const theme = useTheme();
  const patient = usePatient(id);
  const consultation = useConsultation(consultaId);

  if (consultation === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  if (consultation === null || consultation.patientId !== id) {
    return (
      <View style={styles.message}>
        <ErrorText>Consulta não encontrada.</ErrorText>
      </View>
    );
  }
  if (consultation.professionalId !== account.id) {
    return (
      <View style={styles.message}>
        <ErrorText>Só o profissional que registrou esta consulta pode editá-la.</ErrorText>
      </View>
    );
  }

  return (
    <ConsultationForm
      // A key garante que o formulário comece com os dados desta consulta.
      key={consultation.id}
      initialValues={consultationToFormValues(consultation)}
      patientName={patient?.name}
      birthDate={patient?.birthDate}
      submitLabel="Salvar alterações"
      healthHint="Como estavam na data desta consulta. Alterar aqui não muda o cadastro atual do paciente."
      onSubmit={async (data) => {
        await updateConsultation(db, id, account.id, consultation.id, data);
        router.back(); // o detalhamento recarrega ao voltar ao foco
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  message: { padding: Spacing.three },
});
