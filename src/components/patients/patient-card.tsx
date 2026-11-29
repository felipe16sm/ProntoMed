import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PatientListItem } from '@/types/patient';
import { formatTimestampDate } from '@/utils/format';

import { PatientAvatar } from './patient-avatar';

type Props = { patient: PatientListItem; onPress: (id: string) => void };

/** Card da listagem: só nome e data de cadastro — nenhum dado clínico ou de contato. */
export const PatientCard = memo(function PatientCard({ patient, onPress }: Props) {
  const theme = useTheme();
  const createdAt = formatTimestampDate(patient.createdAt);

  return (
    <Pressable
      onPress={() => onPress(patient.id)}
      accessibilityRole="button"
      accessibilityLabel={`${patient.name}, cadastrado em ${createdAt}`}
      accessibilityHint="Abre os detalhes do paciente"
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
      ]}>
      <PatientAvatar name={patient.name} />
      <View style={styles.info}>
        <ThemedText numberOfLines={1} style={styles.name}>
          {patient.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Cadastrado em {createdAt}
        </ThemedText>
        <TestBadge show={patient.isTest} />
      </View>
      <Icon name="chevronRight" size={22} color={theme.textSecondary} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: 16,
    minHeight: 72,
    overflow: 'hidden',
  },
  info: { flex: 1, gap: Spacing.half },
  name: { fontWeight: 600 },
});
