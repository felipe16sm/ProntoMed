import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FamilySummary } from '@/types/family';

export const FamilyCard = memo(function FamilyCard({
  family,
  onPress,
}: {
  family: FamilySummary;
  onPress: (id: string) => void;
}) {
  const theme = useTheme();
  const members = family.memberCount === 1 ? '1 membro' : `${family.memberCount} membros`;
  return (
    <Pressable
      onPress={() => onPress(family.id)}
      accessibilityRole="button"
      accessibilityLabel={`Família ${family.code}, ${family.community ?? 'sem comunidade'}, ${members}`}
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
        <Icon name="home" size={22} color={theme.primary} />
      </View>
      <View style={styles.info}>
        <ThemedText numberOfLines={1} style={styles.code}>
          {family.code}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {[family.community, members].filter(Boolean).join(' · ')}
        </ThemedText>
        <TestBadge show={family.isTest} />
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
    padding: Spacing.three,
    borderRadius: 16,
    minHeight: 72,
    overflow: 'hidden',
  },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: Spacing.half },
  code: { fontWeight: 600 },
});
