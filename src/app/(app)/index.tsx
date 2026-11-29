import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CommunitiesTab } from '@/components/home/communities-tab';
import { FamiliesTab } from '@/components/home/families-tab';
import { PatientsTab } from '@/components/home/patients-tab';
import { Icon } from '@/components/icon';
import { SegmentedControl } from '@/components/segmented-control';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount } from '@/security/vault-context';
import { professionLabel } from '@/types/professional';
import { firstName } from '@/utils/format';

type Tab = 'patients' | 'families' | 'communities';

const TABS: { value: Tab; label: string }[] = [
  { value: 'patients', label: 'Pacientes' },
  { value: 'families', label: 'Famílias' },
  { value: 'communities', label: 'Comunidades' },
];

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function InicioScreen() {
  const theme = useTheme();
  const account = useCurrentAccount();
  const [tab, setTab] = useState<Tab>('patients');

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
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
            accessibilityLabel="Conta e equipe">
            <Icon name="account" size={28} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.hello}>
          <ThemedText style={styles.helloTitle}>
            {greeting()}, {firstName(account.name)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {professionLabel(account.profession)} · @{account.username}
          </ThemedText>
          <TestBadge show={account.isTest ?? false} />
        </View>

        <SegmentedControl options={TABS} value={tab} onChange={setTab} />
      </View>

      {tab === 'patients' ? <PatientsTab /> : tab === 'families' ? <FamiliesTab /> : <CommunitiesTab />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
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
});
