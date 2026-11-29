import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { Consultation } from '@/types/consultation';
import { bodyMassIndex, formatDecimal } from '@/utils/format';

type Row = { label: string; value: string | null };

function vitals(c: Consultation): Row[] {
  const unit = (value: number | null, suffix: string) => (value !== null ? `${value} ${suffix}` : null);
  return [
    {
      label: 'PA',
      value: c.bpSystolic !== null && c.bpDiastolic !== null ? `${c.bpSystolic} x ${c.bpDiastolic} mmHg` : null,
    },
    { label: 'SatO2', value: unit(c.spo2, '%') },
    { label: 'FC', value: unit(c.heartRate, 'bpm') },
    { label: 'FR', value: unit(c.respiratoryRate, 'irpm') },
    { label: 'Temperatura', value: c.temperatureC !== null ? `${formatDecimal(c.temperatureC)} °C` : null },
  ];
}

function measures(c: Consultation): Row[] {
  const bmi = bodyMassIndex(c.weightKg, c.heightCm);
  return [
    { label: 'Peso', value: c.weightKg !== null ? `${formatDecimal(c.weightKg, 2)} kg` : null },
    { label: 'Altura', value: c.heightCm !== null ? `${formatDecimal(c.heightCm)} cm` : null },
    { label: 'IMC', value: bmi !== null ? `${formatDecimal(bmi)} kg/m²` : null },
  ];
}

/** Detalhamento completo de uma consulta, na ordem da ficha de atendimento da ONG. */
export function ConsultationDetails({ consultation: c }: { consultation: Consultation }) {
  return (
    <View style={styles.container}>
      <RowsSection title="Sinais vitais" rows={vitals(c)} />
      <RowsSection title="Medidas" rows={measures(c)} />
      <TextSection title="Subjetivo" text={c.subjective} />
      <TextSection title="Comorbidades" text={c.comorbidities} />
      <TextSection title="Medicações de uso crônico" text={c.chronicMedications} />
      <TextSection title="Objetivo" text={c.objective} />
      <TextSection title="Avaliação" text={c.assessment} />
      <TextSection title="Plano" text={c.plan} />
    </View>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
      {title.toUpperCase()}
    </ThemedText>
  );
}

function RowsSection({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <View style={styles.section}>
      <SectionTitle title={title} />
      <ThemedView type="backgroundElement" style={styles.card}>
        {rows.map((row) => (
          <View key={row.label} style={styles.row}>
            <ThemedText themeColor="textSecondary">{row.label}</ThemedText>
            <ThemedText style={styles.value} themeColor={row.value ? 'text' : 'textSecondary'}>
              {row.value ?? '—'}
            </ThemedText>
          </View>
        ))}
      </ThemedView>
    </View>
  );
}

function TextSection({ title, text }: { title: string; text: string | null }) {
  return (
    <View style={styles.section}>
      <SectionTitle title={title} />
      <ThemedView type="backgroundElement" style={styles.card}>
        {text ? (
          <ThemedText selectable>{text}</ThemedText>
        ) : (
          <ThemedText themeColor="textSecondary">Não informado</ThemedText>
        )}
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
