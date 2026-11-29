import { router } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/form';
import { PatientAvatar } from '@/components/patients/patient-avatar';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useProfessionals } from '@/hooks/use-professionals';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useVault } from '@/security/vault-context';
import { professionLabel, type Professional } from '@/types/professional';
import { formatTimestampDate } from '@/utils/format';

export default function ProfissionaisScreen() {
  const theme = useTheme();
  const current = useCurrentAccount();
  const { accounts } = useVault();
  const { professionals, loading } = useProfessionals();

  const renderItem = useCallback(
    ({ item }: { item: Professional }) => {
      const username = accounts.find((a) => a.id === item.id)?.username;
      return (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <PatientAvatar name={item.name} />
          <View style={styles.info}>
            <ThemedText numberOfLines={1} style={styles.name}>
              {item.name}
              {item.id === current.id ? (
                <ThemedText type="small" themeColor="primary">
                  {'  '}(você)
                </ThemedText>
              ) : null}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {professionLabel(item.profession)}
              {username ? ` · @${username}` : ''}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Cadastrado em {formatTimestampDate(item.createdAt)}
            </ThemedText>
            <TestBadge show={item.isTest} />
          </View>
        </View>
      );
    },
    [accounts, current.id, theme.backgroundElement],
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.content}
        data={professionals}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <ThemedText type="small" themeColor="textSecondary" style={styles.intro}>
            Todos os profissionais abaixo acessam os mesmos pacientes e consultas neste aparelho.
          </ThemedText>
        }
        ListEmptyComponent={
          loading ? <ActivityIndicator style={styles.loading} color={theme.primary} /> : undefined
        }
      />
      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button title="Cadastrar profissional" icon="add" onPress={() => router.push('/profissionais/novo')} />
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
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  intro: { marginBottom: Spacing.three },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
  },
  info: { flex: 1, gap: Spacing.half },
  name: { fontWeight: 600 },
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
