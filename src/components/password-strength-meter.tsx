import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { estimatePasswordStrength } from '@/security/password-strength';

const LEVEL_COLORS: ThemeColor[] = ['danger', 'warning', 'primary', 'success'];
const SEGMENTS = 4;

/**
 * Barra de força da senha. `userInputs` (nome, e-mail…) é usado para penalizar
 * senhas que contenham dados pessoais.
 */
export function PasswordStrengthMeter({
  password,
  userInputs = [],
}: {
  password: string;
  userInputs?: string[];
}) {
  const theme = useTheme();
  const inputsKey = userInputs.join('\n');
  const strength = useMemo(
    () => estimatePasswordStrength(password, inputsKey ? inputsKey.split('\n') : []),
    [password, inputsKey],
  );

  if (!password) return null;
  const color = theme[LEVEL_COLORS[strength.level]];

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Força da senha: ${strength.label}`}
      accessibilityValue={{ min: 0, max: SEGMENTS, now: strength.level + 1 }}>
      <View style={styles.bar}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <View
            key={i}
            style={[
              styles.segment,
              { backgroundColor: i <= strength.level ? color : theme.backgroundSelected },
            ]}
          />
        ))}
      </View>
      <ThemedText type="small">
        Força da senha: <ThemedText type="smallBold" style={{ color }}>{strength.label}</ThemedText>
      </ThemedText>
      {strength.suggestion ? (
        <ThemedText type="small" themeColor="textSecondary">
          {strength.suggestion}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.one },
  bar: { flexDirection: 'row', gap: Spacing.one },
  segment: { flex: 1, height: 6, borderRadius: 3 },
});
