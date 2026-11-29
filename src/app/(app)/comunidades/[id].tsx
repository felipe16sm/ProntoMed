import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { communityCounts } from '@/components/communities/community-card';
import { FamilyCard } from '@/components/families/family-card';
import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { EmptyState } from '@/components/patients/empty-state';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useCommunity } from '@/hooks/use-communities';
import { useTheme } from '@/hooks/use-theme';
import type { FamilySummary } from '@/types/family';

/** Comunidade: famílias atendidas nela, com atalho para cadastrar uma nova família. */
export default function ComunidadeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { community, families } = useCommunity(id);

  const openFamily = useCallback((familyId: string) => {
    router.push({ pathname: '/familias/[id]', params: { id: familyId } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: FamilySummary }) => <FamilyCard family={item} onPress={openFamily} />,
    [openFamily],
  );

  if (community === undefined) {
    return <ActivityIndicator style={styles.loading} color={theme.primary} />;
  }
  if (community === null) {
    return (
      <View style={styles.content}>
        <ErrorText>Comunidade não encontrada.</ErrorText>
      </View>
    );
  }

  const patientCount = families.reduce((sum, f) => sum + f.memberCount, 0);

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.content}
        data={families}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
              <Icon name="community" size={32} color={theme.primary} />
            </View>
            <ThemedText style={styles.name}>{community.name}</ThemedText>
            <TestBadge show={community.isTest} style={styles.centerSelf} />
            <ThemedText themeColor="textSecondary">
              {communityCounts({ familyCount: families.length, patientCount })}
            </ThemedText>
            <ThemedText style={styles.sectionTitle}>Famílias</ThemedText>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="home"
            title="Nenhuma família cadastrada"
            message="Cadastre as famílias (residências) desta comunidade tocando no botão abaixo."
          />
        }
      />
      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button
            title="Adicionar família"
            icon="add"
            onPress={() => router.push({ pathname: '/familias/nova', params: { communityId: community.id } })}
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
  name: { fontSize: 22, lineHeight: 30, fontWeight: 700, textAlign: 'center' },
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
