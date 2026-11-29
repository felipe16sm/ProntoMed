/**
 * SOMENTE PARA TESTES — botões que geram dados fictícios. Exibido apenas quando
 * TEST_TOOLS_ENABLED (desenvolvimento ou APK de teste).
 * Remover (junto com src/dev/) antes de ir para produção.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextField, errorMessage } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase, useVault } from '@/security/vault-context';
import { professionLabel } from '@/types/professional';

import {
  TEST_PROFESSIONAL_PASSWORD,
  createTestProfessional,
  seedDemoData,
  type SeedResult,
  type TestProfessionalResult,
} from './seed-demo-data';

function summary(r: SeedResult) {
  return `${r.families} famílias, ${r.patients} pacientes e ${r.consultations} atendimentos`;
}

export function DevSeedSection() {
  const theme = useTheme();
  return (
    <ThemedView type="backgroundElement" style={[styles.section, { borderColor: theme.warning }]}>
      <ThemedText type="smallBold" style={{ color: theme.warning }}>
        FERRAMENTAS DE TESTE — só aparecem em build de teste
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Tudo o que é criado aqui fica marcado como “Gerado para teste”, no banco e na tela.
      </ThemedText>
      <MyDataBlock />
      <Divider />
      <TestProfessionalBlock />
    </ThemedView>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

/** Gera famílias, pacientes e atendimentos em nome de quem está logado. */
function MyDataBlock() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SeedResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSeed() {
    setBusy(true);
    setError(null);
    try {
      setResult(await seedDemoData(db, account.id));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.block}>
      <ThemedText type="smallBold">Meus atendimentos de teste</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Gera 4 famílias (em comunidades diferentes), com 2 a 4 pacientes cada e 1 a 4 atendimentos
        por paciente, registrados em nome de {account.name}.
      </ThemedText>
      <Button title="Gerar dados fictícios" variant="secondary" onPress={handleSeed} loading={busy} />
      {result ? <ThemedText type="small">Criados: {summary(result)}.</ThemedText> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

/** Cria um profissional de teste (senha 1234) com atendimentos em nome dele. */
function TestProfessionalBlock() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const { accounts, refreshAccounts } = useVault();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<TestProfessionalResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const testAccounts = accounts.filter((a) => a.isTest);

  async function handleCreate() {
    if (!password) {
      setError('Informe a sua senha para autorizar o cadastro.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setCreated(await createTestProfessional(db, account.id, password));
      await refreshAccounts();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <View style={styles.block}>
      <ThemedText type="smallBold">Profissional de teste</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Cria um profissional aleatório com senha “{TEST_PROFESSIONAL_PASSWORD}”, 2 famílias com
        atendimentos dele e mais alguns atendimentos dele em pacientes de teste já existentes
        (simulando a rotação). Como no cadastro normal, é preciso a sua senha para autorizar.
      </ThemedText>
      <TextField
        label={`Senha de ${account.name}`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
      <Button title="Criar profissional de teste" variant="secondary" onPress={handleCreate} loading={busy} />
      {error ? <ErrorText>{error}</ErrorText> : null}

      {created ? (
        <View style={styles.credentials}>
          <ThemedText type="smallBold">Criado: {created.name} ({created.profession})</ThemedText>
          <ThemedText type="small">
            Usuário: <ThemedText type="smallBold">@{created.username}</ThemedText> · Senha:{' '}
            <ThemedText type="smallBold">{created.password}</ThemedText>
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Gerados: {summary(created.seed)}, mais {created.rotationConsultations} atendimentos em
            pacientes de teste existentes.
          </ThemedText>
        </View>
      ) : null}

      {testAccounts.length > 0 ? (
        <View style={styles.credentials}>
          <ThemedText type="smallBold">Contas de teste neste aparelho</ThemedText>
          {testAccounts.map((a) => (
            <ThemedText key={a.id} type="small">
              @{a.username} — {a.name} ({professionLabel(a.profession)}) · senha{' '}
              <ThemedText type="smallBold">{TEST_PROFESSIONAL_PASSWORD}</ThemedText>
            </ThemedText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.three,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  block: { gap: Spacing.two },
  divider: { height: StyleSheet.hairlineWidth },
  credentials: { gap: Spacing.one, paddingTop: Spacing.one },
});
