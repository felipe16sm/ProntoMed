import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { EmptyState } from '@/components/patients/empty-state';
import { PatientCard } from '@/components/patients/patient-card';
import { SearchField } from '@/components/patients/search-field';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useMedico } from '@/hooks/use-medico';
import { usePatients } from '@/hooks/use-patients';
import { useTheme } from '@/hooks/use-theme';
import type { PatientListItem } from '@/types/patient';
import { firstName } from '@/utils/format';

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function PacientesScreen() {
  const theme = useTheme();
  const medico = useMedico();
  const [search, setSearch] = useState('');
  const { patients, total, loading, error, searching } = usePatients(search);

  const openPatient = useCallback((id: string) => {
    router.push({ pathname: '/pacientes/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PatientListItem }) => <PatientCard patient={item} onPress={openPatient} />,
    [openPatient],
  );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        {/* Cabeçalho */}
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <Image source={require('@/assets/images/logo.png')} style={styles.logo} accessible={false} />
            <ThemedText style={styles.brandName} accessibilityRole="header">
              ProntoMed
            </ThemedText>
          </View>
          <Pressable
            onPress={() => router.push('/conta')}
            hitSlop={8}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Conta e segurança">
            <Icon name="account" size={28} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.hello}>
          <ThemedText style={styles.helloTitle}>
            {greeting()}
            {medico ? `, ${firstName(medico.nome)}` : ''}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {total === 1 ? '1 paciente cadastrado' : `${total} pacientes cadastrados`}
          </ThemedText>
        </View>

        <SearchField value={search} onChangeText={setSearch} />

        <ThemedText style={styles.sectionTitle}>Pacientes</ThemedText>

        <FlatList
          style={styles.flex}
          data={patients}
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
            ) : searching ? (
              <EmptyState
                icon="search"
                title="Nenhum paciente encontrado"
                message="Confira a grafia do nome ou pesquise por outra parte dele."
              />
            ) : (
              <EmptyState
                icon="group"
                title="Nenhum paciente cadastrado"
                message="Cadastre seu primeiro paciente tocando no botão abaixo."
              />
            )
          }
        />
      </View>

      <SafeAreaView
        edges={['bottom']}
        style={[styles.footer, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <View style={styles.footerContent}>
          <Button title="Cadastrar novo paciente" icon="add" onPress={() => router.push('/pacientes/novo')} />
        </View>
      </SafeAreaView>
    </SafeAreaView>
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
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  logo: { width: 32, height: 32 },
  brandName: { fontSize: 20, fontWeight: 700 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  hello: { gap: Spacing.half },
  helloTitle: { fontSize: 24, lineHeight: 32, fontWeight: 600 },
  sectionTitle: { fontSize: 18, fontWeight: 700, marginBottom: -Spacing.one },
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
