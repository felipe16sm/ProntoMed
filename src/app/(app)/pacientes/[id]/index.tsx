import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { PatientAvatar } from '@/components/patients/patient-avatar';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { SEX_OPTIONS } from '@/types/patient';
import { professionLabel } from '@/types/professional';
import { formatIsoDate, formatTimestampDate, maskCns, maskCpf, maskPhone } from '@/utils/format';

/** Detalhes do paciente: dados cadastrais, família, saúde e acesso ao histórico de consultas. */
export default function PacienteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const patient = usePatient(id);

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

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/pacientes/[id]/editar', params: { id: patient.id } })}
              hitSlop={12}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel="Editar paciente">
              <ThemedText style={[styles.headerButtonText, { color: theme.primary }]}>Editar</ThemedText>
            </Pressable>
          ),
        }}
      />

      <View style={styles.header}>
        <PatientAvatar name={patient.name} size={72} />
        <ThemedText style={styles.name}>{patient.name}</ThemedText>
        <TestBadge show={patient.isTest} style={styles.centerSelf} />
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Cadastrado em {formatTimestampDate(patient.createdAt)}
          {patient.createdBy
            ? ` por ${patient.createdBy.name} (${professionLabel(patient.createdBy.profession)})`
            : ''}
        </ThemedText>
      </View>

      <Button
        title="Histórico de consultas"
        icon="history"
        onPress={() => router.push({ pathname: '/pacientes/[id]/consultas', params: { id: patient.id } })}
      />

      {patient.family ? (
        <Pressable
          onPress={() => router.push({ pathname: '/familias/[id]', params: { id: patient.family!.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Família ${patient.family.code}`}
          style={({ pressed }) => [
            styles.familyCard,
            { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Icon name="home" size={24} color={theme.primary} />
          <View style={styles.flex}>
            <ThemedText type="small" themeColor="textSecondary">
              Família
            </ThemedText>
            <ThemedText style={styles.value}>{patient.family.code}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {patient.family.community ?? 'Comunidade não informada'}
            </ThemedText>
          </View>
          <Icon name="chevronRight" size={22} color={theme.textSecondary} />
        </Pressable>
      ) : (
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText themeColor="textSecondary">
            Sem família vinculada. Use “Editar” para vincular.
          </ThemedText>
        </ThemedView>
      )}

      <Card title="Saúde">
        <Row label="Comorbidades" value={patient.comorbidities} multiline />
        <Row label="Medicações de uso crônico" value={patient.chronicMedications} multiline />
      </Card>

      <Card title="Dados cadastrais">
        <Row label="Data de nascimento" value={patient.birthDate ? formatIsoDate(patient.birthDate) : null} />
        <Row label="Sexo" value={sex ?? null} />
        <Row label="CNS" value={patient.cns ? maskCns(patient.cns) : null} />
        <Row label="CPF" value={patient.cpf ? maskCpf(patient.cpf) : null} />
        <Row label="Telefone" value={patient.phone ? maskPhone(patient.phone) : null} />
        <Row label="E-mail" value={patient.email} />
      </Card>
    </ScrollView>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ThemedText>
      <ThemedView type="backgroundElement" style={styles.card}>
        {children}
      </ThemedView>
    </View>
  );
}

function Row({ label, value, multiline }: { label: string; value: string | null; multiline?: boolean }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText style={styles.value} themeColor={value ? 'text' : 'textSecondary'} selectable={multiline}>
        {value ?? 'Não informado'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: Spacing.six },
  page: {
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  name: { fontSize: 22, lineHeight: 30, fontWeight: 700, textAlign: 'center' },
  center: { textAlign: 'center' },
  centerSelf: { alignSelf: 'center' },
  section: { gap: Spacing.two },
  sectionTitle: { letterSpacing: 0.8 },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.three },
  familyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
  },
  row: { gap: Spacing.half },
  value: { fontWeight: 500 },
  headerButton: { paddingHorizontal: Spacing.two, minHeight: 44, justifyContent: 'center' },
  headerButtonText: { fontWeight: 600 },
});
