import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View, type ListRenderItem } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ErrorText } from '@/components/form';
import { SearchField } from '@/components/patients/search-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Estrutura comum das abas da tela inicial: busca, título, lista e botão fixo de cadastro. */
export function HomeList<T extends { id: string }>({
  search,
  onSearch,
  searchPlaceholder,
  filters,
  title,
  items,
  renderItem,
  loading,
  error,
  empty,
  actionTitle,
  onAction,
}: {
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  /** Filtros extras exibidos abaixo da busca (ex.: por profissional). */
  filters?: ReactElement;
  title: string;
  items: T[];
  renderItem: ListRenderItem<T>;
  loading: boolean;
  error: string | null;
  empty: ReactElement;
  actionTitle: string;
  onAction: () => void;
}) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.page}>
        <SearchField value={search} onChangeText={onSearch} placeholder={searchPlaceholder} />
        {filters}
        <ThemedText style={styles.title}>{title}</ThemedText>
        <FlatList
          style={styles.flex}
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={Separator}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={styles.loading} color={theme.primary} />
            ) : error ? (
              <ErrorText>{error}</ErrorText>
            ) : (
              empty
            )
          }
        />
      </View>
      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button title={actionTitle} icon="add" onPress={onAction} />
        </View>
      </SafeAreaView>
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  title: { fontSize: 18, fontWeight: 700, marginBottom: -Spacing.one },
  listContent: { paddingBottom: Spacing.four, flexGrow: 1 },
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
