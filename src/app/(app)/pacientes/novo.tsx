import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { PatientForm } from '@/components/patients/patient-form';
import { Spacing } from '@/constants/theme';
import { createPatient } from '@/db/patient-repository';
import { useFamily } from '@/hooks/use-families';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import { EMPTY_PATIENT_FORM } from '@/validation/patient';

/** Cadastro de paciente. Com `?familyId=`, já vem com a família selecionada. */
export default function NovoPacienteScreen() {
  const { familyId } = useLocalSearchParams<{ familyId?: string }>();
  return familyId ? <NewInFamily familyId={familyId} /> : <NewPatient />;
}

function NewInFamily({ familyId }: { familyId: string }) {
  const theme = useTheme();
  const { family } = useFamily(familyId);
  if (family === undefined) {
    return <ActivityIndicator style={{ marginTop: Spacing.six }} color={theme.primary} />;
  }
  return (
    <NewPatient
      initialFamily={family ? { id: family.id, code: family.code, community: family.community } : null}
    />
  );
}

function NewPatient({
  initialFamily = null,
}: {
  initialFamily?: { id: string; code: string; community: string | null } | null;
}) {
  const db = useDatabase();
  const account = useCurrentAccount();
  return (
    <PatientForm
      initialValues={EMPTY_PATIENT_FORM}
      initialFamily={initialFamily}
      submitLabel="Salvar paciente"
      onSubmit={async (data) => {
        await createPatient(db, data, account.id);
        router.back(); // a lista recarrega ao voltar ao foco
      }}
    />
  );
}
