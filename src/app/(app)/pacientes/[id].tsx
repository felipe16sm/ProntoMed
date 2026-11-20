import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { PatientAvatar } from '@/components/patients/patient-avatar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { getPatientById } from '@/db/patient-repository';
import { useTheme } from '@/hooks/use-theme';
import { useDatabase } from '@/security/vault-context';
import { SEX_OPTIONS, type Patient } from '@/types/patient';
import { formatIsoDate, formatTimestampDate, maskCpf, maskPhone } from '@/utils/format';

/**
 * Detalhes do paciente — versão inicial, apenas com os dados cadastrais.
 * O prontuário (consultas, histórico clínico) será adicionado em etapas futuras.
 */
export default function PacienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const theme = useTheme();
  const [patient, setPatient] = useState<Patient | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getPatientById(db, id)
      .then((p) => active && setPatient(p))
      .catch(() => active && setPatient(null));
    return () => {
      active = false;
    };
  }, [db, id]);

  if (patient === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  if (patient === null) {
    return (
      <View style={styles.page}>
        <ErrorText>Paciente não encontrado.</ErrorText>
      </View>
    );
  }

  const sex = SEX_OPTIONS.find((o) => o.value === patient.sex)?.label;
  const rows: [string, string | null][] = [
    ['Data de nascimento', patient.birthDate ? formatIsoDate(patient.birthDate) : null],
    ['Sexo', sex ?? null],
    ['Telefone', patient.phone ? maskPhone(patient.phone) : null],
    ['E-mail', patient.email],
    ['CPF', patient.cpf ? maskCpf(patient.cpf) : null],
  ];

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <PatientAvatar name={patient.name} size={72} />
        <ThemedText style={styles.name}>{patient.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Cadastrado em {formatTimestampDate(patient.createdAt)}
        </ThemedText>
      </View>

      <ThemedView type="backgroundElement" style={styles.card}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
              {label}
            </ThemedText>
            <ThemedText style={styles.value}>{value ?? 'Não informado'}</ThemedText>
          </View>
        ))}
      </ThemedView>

      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        O prontuário do paciente (consultas e histórico clínico) estará disponível nas próximas
        versões.
      </ThemedText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  page: {
    padding: Spacing.three,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  name: { fontSize: 22, lineHeight: 30, fontWeight: 700, textAlign: 'center' },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.three },
  row: { gap: Spacing.half },
  value: { fontWeight: 500 },
  note: { textAlign: 'center' },
});
