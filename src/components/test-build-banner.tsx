import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TEST_TOOLS_ENABLED } from '@/constants/build-flags';
import { useTheme } from '@/hooks/use-theme';

/**
 * Etiqueta fixa no topo de todas as telas indicando que o app não é a versão de produção:
 * "VERSÃO DE TESTE" (APK de teste) ou "DESENVOLVIMENTO" (rodando pelo Metro).
 * Não ocupa espaço no layout nem bloqueia toques. Não aparece no build de produção.
 */
export function TestBuildBanner() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  if (!TEST_TOOLS_ENABLED) return null;

  const label = __DEV__ ? 'DESENVOLVIMENTO' : 'VERSÃO DE TESTE';
  return (
    <View
      pointerEvents="none"
      style={[styles.container, { top: insets.top + 2 }]}
      accessible
      accessibilityLabel={`${label}. Não use dados reais de pacientes.`}>
      <View style={[styles.pill, { backgroundColor: theme.warning }]}>
        <Text style={styles.text}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    // Acima das telas, mas abaixo da animação de abertura (zIndex 1000).
    zIndex: 999,
    elevation: 999,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    opacity: 0.92,
  },
  text: { color: '#FFFFFF', fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 0.8 },
});
