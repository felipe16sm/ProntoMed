import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { EmptyState } from '@/components/patients/empty-state';
import { PatientCard } from '@/components/patients/patient-card';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFamily } from '@/hooks/use-families';
import { useTheme } from '@/hooks/use-theme';
import type { PatientListItem } from '@/types/patient';
import { formatTimestampDate } from '@/utils/format';

/** Família: comunidade e membros, com atalho para cadastrar um novo membro. */
export default function FamiliaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { family, members } = useFamily(id);

  const openPatient = useCallback((patientId: string) => {
    router.push({ pathname: '/pacientes/[id]', params: { id: patientId } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PatientListItem }) => <PatientCard patient={item} onPress={openPatient} />,
    [openPatient],
  );

  if (family === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  if (family === null) {
    return (
      <View style={styles.content}>
        <ErrorText>Família não encontrada.</ErrorText>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.content}
        data={members}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
              <Icon name="home" size={32} color={theme.primary} />
            </View>
            <ThemedText style={styles.code}>{family.code}</ThemedText>
            <TestBadge show={family.isTest} style={styles.centerSelf} />
            {family.communityId && family.community ? (
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/comunidades/[id]', params: { id: family.communityId! } })
                }
                hitSlop={8}
                accessibilityRole="link"
                accessibilityLabel={`Comunidade ${family.community}`}
                style={styles.communityLink}>
                <Icon name="community" size={16} color={theme.primary} />
                <ThemedText type="smallBold" themeColor="primary">
                  {family.community}
                </ThemedText>
              </Pressable>
            ) : (
              <ThemedText themeColor="textSecondary">Comunidade não informada</ThemedText>
            )}
            <ThemedText type="small" themeColor="textSecondary">
              Cadastrada em {formatTimestampDate(family.createdAt)}
            </ThemedText>
            <ThemedText style={styles.sectionTitle}>
              Membros{members.length > 0 ? ` (${members.length})` : ''}
            </ThemedText>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="group"
            title="Nenhum membro cadastrado"
            message="Cadastre os moradores desta família tocando no botão abaixo."
          />
        }
      />
      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button
            title="Adicionar membro"
            icon="add"
            onPress={() => router.push({ pathname: '/pacientes/novo', params: { familyId: family.id } })}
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
  loading: { marginTop: Spacing.six },
  content: {
    padding: Spacing.three,
    paddingBottom: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  header: { alignItems: 'center', gap: Spacing.one, marginBottom: Spacing.three },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  centerSelf: { alignSelf: 'center' },
  communityLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  code: { fontSize: 22, lineHeight: 30, fontWeight: 700, textAlign: 'center' },
  sectionTitle: { alignSelf: 'flex-start', fontSize: 18, fontWeight: 700, marginTop: Spacing.four },
  separator: { height: Spacing.two },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  footerContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
});
