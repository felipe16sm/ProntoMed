import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { TestBuildBanner } from '@/components/test-build-banner';
import { VaultProvider, useVault } from '@/security/vault-context';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // FLAG_SECURE: bloqueia capturas/gravação de tela e oculta o conteúdo em "apps recentes".
  usePreventScreenCapture();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Necessário para os formulários rolarem até o campo em foco quando o teclado abre. */}
      <KeyboardProvider>
        <VaultProvider>
          <AnimatedSplashOverlay />
          <RootNavigator />
          {/* Etiqueta "VERSÃO DE TESTE"/"DESENVOLVIMENTO" — some no build de produção. */}
          <TestBuildBanner />
        </VaultProvider>
      </KeyboardProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { status } = useVault();

  if (status === 'loading') return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'unlocked'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>

      <Stack.Protected guard={status === 'recovery-code'}>
        <Stack.Screen name="codigo-recuperacao" options={{ gestureEnabled: false }} />
      </Stack.Protected>

      <Stack.Protected guard={status === 'locked'}>
        <Stack.Screen name="login" />
        <Stack.Screen
          name="recuperar-senha"
          options={{ headerShown: true, title: 'Recuperar acesso' }}
        />
      </Stack.Protected>

      <Stack.Protected guard={status === 'unregistered'}>
        <Stack.Screen name="cadastro" />
      </Stack.Protected>
    </Stack>
  );
}
