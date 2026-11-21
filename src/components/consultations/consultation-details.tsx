import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { Consultation } from '@/types/consultation';
import { bodyMassIndex, formatDecimal } from '@/utils/format';

type Row = { label: string; value: string | null };

function anthropometry(c: Consultation): Row[] {
  const bmi = bodyMassIndex(c.weightKg, c.heightCm);
  return [
    { label: 'Peso', value: c.weightKg !== null ? `${formatDecimal(c.weightKg, 2)} kg` : null },
    { label: 'Altura', value: c.heightCm !== null ? `${formatDecimal(c.heightCm)} cm` : null },
    { label: 'IMC', value: bmi !== null ? `${formatDecimal(bmi)} kg/m²` : null },
  ];
}

function vitals(c: Consultation): Row[] {
  return [
    {
      label: 'Pressão arterial',
      value: c.bpSystolic !== null && c.bpDiastolic !== null ? `${c.bpSystolic}/${c.bpDiastolic} mmHg` : null,
    },
    { label: 'Frequência cardíaca', value: c.heartRate !== null ? `${c.heartRate} bpm` : null },
    { label: 'Temperatura', value: c.temperatureC !== null ? `${formatDecimal(c.temperatureC)} °C` : null },
  ];
}

/** Detalhamento completo de uma consulta, organizado nas mesmas seções do cadastro. */
export function ConsultationDetails({ consultation }: { consultation: Consultation }) {
  return (
    <View style={styles.container}>
      <Section title="Medidas antropométricas" rows={anthropometry(consultation)} />
      <Section title="Sinais vitais" rows={vitals(consultation)} />

      <View style={styles.section}>
        <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
          AVALIAÇÃO
        </ThemedText>
        <ThemedView type="backgroundElement" style={styles.card}>
          {consultation.assessment ? (
            <ThemedText selectable>{consultation.assessment}</ThemedText>
          ) : (
            <ThemedText themeColor="textSecondary">Não informada</ThemedText>
          )}
        </ThemedView>
      </View>
    </View>
  );
}

function Section({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ThemedText>
      <ThemedView type="backgroundElement" style={styles.card}>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <ThemedText themeColor="textSecondary">{row.label}</ThemedText>
            <ThemedText
              style={styles.value}
              themeColor={row.value ? 'text' : 'textSecondary'}>
              {row.value ?? '—'}
            </ThemedText>
          </View>
        ))}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.four },
  section: { gap: Spacing.two },
  sectionTitle: { letterSpacing: 0.8 },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.three },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  value: { fontWeight: 600, textAlign: 'right', flexShrink: 1 },
});
