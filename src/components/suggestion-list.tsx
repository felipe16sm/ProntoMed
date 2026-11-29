import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type Suggestion = {
  key: string;
  title: string;
  subtitle?: string;
  icon?: IconName;
  onPress: () => void;
};

/** Lista de sugestões exibida logo abaixo de um campo (autocompletar). */
export function SuggestionList({ items, emptyText }: { items: Suggestion[]; emptyText?: string }) {
  const theme = useTheme();
  if (items.length === 0 && !emptyText) return null;
  return (
    <View
      style={[styles.container, { borderColor: theme.border, backgroundColor: theme.background }]}
      accessibilityRole="list">
      {items.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
          {emptyText}
        </ThemedText>
      ) : (
        items.map((item, index) => (
          <Pressable
            key={item.key}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={item.subtitle ? `${item.title}, ${item.subtitle}` : item.title}
            android_ripple={{ color: theme.backgroundSelected }}
            style={[
              styles.row,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
            ]}>
            {item.icon ? <Icon name={item.icon} size={20} color={theme.primary} /> : null}
            <View style={styles.text}>
              <ThemedText numberOfLines={1} style={styles.title}>
                {item.title}
              </ThemedText>
              {item.subtitle ? (
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {item.subtitle}
                </ThemedText>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: Spacing.two, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: 48,
  },
  text: { flex: 1, gap: Spacing.half },
  title: { fontWeight: 600 },
  empty: { padding: Spacing.three },
});
