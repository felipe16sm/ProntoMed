import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

export default function AppLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        contentStyle: { backgroundColor: theme.background },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Pacientes' }} />
      <Stack.Screen name="pacientes/novo" options={{ title: 'Novo paciente' }} />
      <Stack.Screen name="pacientes/[id]" options={{ title: 'Paciente' }} />
      <Stack.Screen name="conta" options={{ title: 'Conta e segurança' }} />
    </Stack>
  );
}
