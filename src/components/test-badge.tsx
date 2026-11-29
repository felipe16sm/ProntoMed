import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Etiqueta para dados criados pelos botões de teste (src/dev). Não renderiza nada se `show` for falso. */
export function TestBadge({ show = true, style }: { show?: boolean; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  if (!show) return null;
  return (
    <View
      style={[styles.badge, { borderColor: theme.warning }, style]}
      accessible
      accessibilityLabel="Gerado para teste">
      <ThemedText style={[styles.text, { color: theme.warning }]}>GERADO PARA TESTE</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: Spacing.one + Spacing.half,
    paddingVertical: 1,
  },
  text: { fontSize: 10, lineHeight: 14, fontWeight: 700, letterSpacing: 0.5 },
});
