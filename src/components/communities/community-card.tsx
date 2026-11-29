import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CommunitySummary } from '@/types/community';

export function communityCounts(c: Pick<CommunitySummary, 'familyCount' | 'patientCount'>) {
  const families = c.familyCount === 1 ? '1 família' : `${c.familyCount} famílias`;
  const patients = c.patientCount === 1 ? '1 paciente' : `${c.patientCount} pacientes`;
  return `${families} · ${patients}`;
}

export const CommunityCard = memo(function CommunityCard({
  community,
  onPress,
}: {
  community: CommunitySummary;
  onPress: (id: string) => void;
}) {
  const theme = useTheme();
  const counts = communityCounts(community);
  return (
    <Pressable
      onPress={() => onPress(community.id)}
      accessibilityRole="button"
      accessibilityLabel={`${community.name}, ${counts}`}
      android_ripple={{ color: theme.backgroundSelected }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
        <Icon name="community" size={22} color={theme.primary} />
      </View>
      <View style={styles.info}>
        <ThemedText numberOfLines={2} style={styles.name}>
          {community.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {counts}
        </ThemedText>
        <TestBadge show={community.isTest} />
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
  name: { fontWeight: 600 },
});
