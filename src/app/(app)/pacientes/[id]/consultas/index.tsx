import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConsultationListItem } from '@/components/consultations/consultation-list-item';
import { Button, ErrorText } from '@/components/form';
import { EmptyState } from '@/components/patients/empty-state';
import { ProfessionalFilter } from '@/components/professionals/professional-filter';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useConsultations } from '@/hooks/use-consultations';
import { usePatient } from '@/hooks/use-patient';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount } from '@/security/vault-context';
import type { ConsultationListItem as Item } from '@/types/consultation';

export default function HistoricoConsultasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const patient = usePatient(id);
  const account = useCurrentAccount();
  const { consultations, loading, error } = useConsultations(id);
  // null = todas; senão, só as consultas registradas pelo profissional escolhido.
  const [professionalId, setProfessionalId] = useState<string | null>(null);

  // Só oferece no filtro os profissionais que atenderam este paciente.
  const authors = useMemo(() => {
    const byId = new Map<string, string>();
    for (const c of consultations) {
      if (c.professionalId) byId.set(c.professionalId, c.authorName ?? 'Profissional');
    }
    return [...byId].map(([pid, name]) => ({ id: pid, name }));
  }, [consultations]);
  const visible = professionalId
    ? consultations.filter((c) => c.professionalId === professionalId)
    : consultations;

  const openConsultation = useCallback(
    (consultaId: string) => {
      router.push({ pathname: '/pacientes/[id]/consultas/[consultaId]', params: { id, consultaId } });
    },
    [id],
  );

  const renderItem = useCallback(
    ({ item }: { item: Item }) => <ConsultationListItem consultation={item} onPress={openConsultation} />,
    [openConsultation],
  );

  const count = visible.length;

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.content}
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText style={styles.patientName} numberOfLines={2}>
              {patient?.name ?? ' '}
            </ThemedText>
            {!loading && count > 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {count === 1 ? '1 consulta' : `${count} consultas`}
                {professionalId ? ' deste profissional' : ' registradas'}
              </ThemedText>
            ) : null}
            {authors.length > 1 ? (
              <View style={styles.filter}>
                <ProfessionalFilter
                  professionals={authors}
                  currentId={account.id}
                  value={professionalId}
                  onChange={setProfessionalId}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={styles.loading} color={theme.primary} />
          ) : error ? (
            <ErrorText>{error}</ErrorText>
          ) : professionalId ? (
            <EmptyState
              icon="notes"
              title="Nenhuma consulta deste profissional"
              message="Toque em “Todos” para ver o histórico completo."
            />
          ) : (
            <EmptyState
              icon="notes"
              title="Nenhuma consulta registrada"
              message="As consultas cadastradas aparecerão aqui, da mais recente para a mais antiga."
            />
          )
        }
      />

      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button
            title="Nova consulta"
            icon="add"
            onPress={() => router.push({ pathname: '/pacientes/[id]/consultas/nova', params: { id } })}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  header: { gap: Spacing.half, marginBottom: Spacing.three },
  patientName: { fontSize: 20, lineHeight: 28, fontWeight: 700 },
  filter: { marginTop: Spacing.two },
  separator: { height: Spacing.two },
  loading: { marginTop: Spacing.five },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  footerContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
});
