import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ConsultationListItem as Item } from '@/types/consultation';
import { formatIsoDate } from '@/utils/format';

/** Linha do histórico: apenas a data; o detalhamento abre ao tocar. */
export const ConsultationListItem = memo(function ConsultationListItem({
  consultation,
  onPress,
}: {
  consultation: Item;
  onPress: (id: string) => void;
}) {
  const theme = useTheme();
  const date = formatIsoDate(consultation.date);

  return (
    <Pressable
      onPress={() => onPress(consultation.id)}
      accessibilityRole="button"
      accessibilityLabel={`Consulta de ${date}`}
      accessibilityHint="Abre o detalhamento da consulta"
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
      ]}>
      <Icon name="calendar" size={22} color={theme.primary} />
      <ThemedText style={styles.date}>{date}</ThemedText>
      <TestBadge show={consultation.isTest} />
      <Icon name="chevronRight" size={22} color={theme.textSecondary} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    minHeight: 60,
    borderRadius: 14,
    overflow: 'hidden',
  },
  date: { flex: 1, fontWeight: 600 },
});
