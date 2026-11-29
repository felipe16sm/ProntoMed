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
      <Stack.Screen name="pacientes/[id]/index" options={{ title: 'Paciente' }} />
      <Stack.Screen name="pacientes/[id]/editar" options={{ title: 'Editar paciente' }} />
      <Stack.Screen name="pacientes/[id]/consultas/index" options={{ title: 'Histórico de consultas' }} />
      <Stack.Screen name="pacientes/[id]/consultas/nova" options={{ title: 'Nova consulta' }} />
      <Stack.Screen name="pacientes/[id]/consultas/[consultaId]/index" options={{ title: 'Consulta' }} />
      <Stack.Screen
        name="pacientes/[id]/consultas/[consultaId]/editar"
        options={{ title: 'Editar consulta' }}
      />
      <Stack.Screen name="conta" options={{ title: 'Conta e equipe' }} />
      <Stack.Screen name="familias/nova" options={{ title: 'Nova família' }} />
      <Stack.Screen name="familias/[id]" options={{ title: 'Família' }} />
      <Stack.Screen name="comunidades/nova" options={{ title: 'Nova comunidade' }} />
      <Stack.Screen name="comunidades/[id]" options={{ title: 'Comunidade' }} />
      <Stack.Screen name="profissionais/index" options={{ title: 'Profissionais da equipe' }} />
      <Stack.Screen name="profissionais/novo" options={{ title: 'Cadastrar profissional' }} />
    </Stack>
  );
}
