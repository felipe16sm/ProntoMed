import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Logo + nome do app, exibido no topo das telas de acesso. */
export function BrandHeader({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.container}>
      <Image
        source={require('@/assets/images/logo.png')}
        style={styles.logo}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
      <ThemedText type="subtitle" accessibilityRole="header">
        ProntoMed
      </ThemedText>
      {subtitle ? (
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          {subtitle}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.three },
  logo: { width: 96, height: 96 },
  subtitle: { textAlign: 'center' },
});
