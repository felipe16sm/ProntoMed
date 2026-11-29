import { Stack, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ConsultationDetails } from '@/components/consultations/consultation-details';
import { ErrorText } from '@/components/form';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useConsultation } from '@/hooks/use-consultations';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount } from '@/security/vault-context';
import { professionLabel } from '@/types/professional';
import { formatIsoDate } from '@/utils/format';

function formatTimestamp(value: string) {
  const date = new Date(value);
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${date.toLocaleDateString('pt-BR')} às ${time}`;
}

export default function ConsultaScreen() {
  const { id, consultaId } = useLocalSearchParams<{ id: string; consultaId: string }>();
  const theme = useTheme();
  const account = useCurrentAccount();
  const patient = usePatient(id);
  const consultation = useConsultation(consultaId);

  if (consultation === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  // Garante que a consulta pertence ao paciente da rota.
  if (consultation === null || consultation.patientId !== id) {
    return (
      <View style={styles.page}>
        <ErrorText>Consulta não encontrada.</ErrorText>
      </View>
    );
  }

  const edited = consultation.updatedAt !== consultation.createdAt;
  // Só o autor pode editar a própria consulta.
  const canEdit = consultation.professionalId === account.id;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen
        options={{
          headerRight: () =>
            canEdit ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/pacientes/[id]/consultas/[consultaId]/editar',
                  params: { id, consultaId },
                })
              }
              hitSlop={12}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel="Editar consulta">
              <ThemedText style={[styles.headerButtonText, { color: theme.primary }]}>Editar</ThemedText>
            </Pressable>
            ) : null,
        }}
      />

      <View style={styles.header}>
        <ThemedText style={styles.date}>{formatIsoDate(consultation.date)}</ThemedText>
        <TestBadge show={consultation.isTest} />
        {patient ? (
          <ThemedText type="small" themeColor="textSecondary">
            {patient.name}
          </ThemedText>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          Registrada por{' '}
          <ThemedText type="smallBold">
            {consultation.author
              ? `${consultation.author.name} (${professionLabel(consultation.author.profession)})`
              : 'profissional não identificado'}
          </ThemedText>
        </ThemedText>
        {edited ? (
          <ThemedText type="small" themeColor="textSecondary">
            Editada em {formatTimestamp(consultation.updatedAt)}
          </ThemedText>
        ) : null}
      </View>
      <ConsultationDetails consultation={consultation} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.six },
  page: {
    padding: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { gap: Spacing.half },
  date: { fontSize: 22, lineHeight: 30, fontWeight: 700 },
  headerButton: { paddingHorizontal: Spacing.two, minHeight: 44, justifyContent: 'center' },
  headerButtonText: { fontWeight: 600 },
});
