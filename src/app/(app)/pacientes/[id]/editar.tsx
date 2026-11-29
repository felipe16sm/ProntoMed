import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { PatientForm } from '@/components/patients/patient-form';
import { Spacing } from '@/constants/theme';
import { updatePatient } from '@/db/patient-repository';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { useDatabase } from '@/security/vault-context';
import { patientToFormValues } from '@/validation/patient';

/** Edição dos dados cadastrais do paciente (qualquer profissional da equipe pode editar). */
export default function EditarPacienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const theme = useTheme();
  const patient = usePatient(id);

  if (patient === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  if (patient === null) {
    return (
      <View style={styles.message}>
        <ErrorText>Paciente não encontrado.</ErrorText>
      </View>
    );
  }

  return (
    <PatientForm
      key={patient.id}
      initialValues={patientToFormValues(patient)}
      initialFamily={patient.family}
      submitLabel="Salvar alterações"
      onSubmit={async (data) => {
        await updatePatient(db, patient.id, data);
        router.back(); // os detalhes recarregam ao voltar ao foco
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  message: { padding: Spacing.three },
});
