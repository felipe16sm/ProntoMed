import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import {
  Button,
  ErrorText,
  KEYBOARD_OFFSET,
  PasswordRequirements,
  TextField,
  errorMessage,
} from '@/components/form';
import { RecoveryCodeCard } from '@/components/recovery-code-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { setGoogleLink } from '@/db/professional-repository';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { TEST_TOOLS_ENABLED } from '@/constants/build-flags';
import { DevSeedSection } from '@/dev/dev-seed-section';
import { useProfessional } from '@/hooks/use-professionals';
import { isGoogleConfigured, linkGoogleAccount } from '@/security/google-link';
import { validatePassword } from '@/security/validation';
import * as vault from '@/security/vault';
import { useCurrentAccount, useDatabase, useVault } from '@/security/vault-context';
import { professionLabel, type Professional } from '@/types/professional';

export default function ContaScreen() {
  const { lock } = useVault();
  const account = useCurrentAccount();
  const { professional, reload } = useProfessional(account.id);

  return (
    <ThemedView style={styles.flex}>
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_OFFSET}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <Section title="Profissional">
            <ThemedText>{account.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {professionLabel(account.profession)} · @{account.username}
            </ThemedText>
          </Section>

          <Section title="Equipe">
            <ThemedText type="small" themeColor="textSecondary">
              Veja os profissionais com acesso a este aparelho e cadastre novos.
            </ThemedText>
            <Button
              title="Profissionais da equipe"
              variant="secondary"
              icon="group"
              onPress={() => router.push('/profissionais')}
            />
          </Section>

          {professional?.email ? <GoogleSection professional={professional} onChange={reload} /> : null}
          <ChangePasswordSection />
          <RecoveryCodeSection />

          {/* SOMENTE PARA TESTES: some nos builds de produção. */}
          {TEST_TOOLS_ENABLED ? <DevSeedSection /> : null}

          <Button title="Sair" variant="danger" onPress={() => void lock()} />
        </View>
      </KeyboardAwareScrollView>
    </ThemedView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ThemedView type="backgroundElement" style={styles.section}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </ThemedView>
  );
}

function LockoutOrError({ locked, secondsLeft, error }: { locked: boolean; secondsLeft: number; error: string | null }) {
  if (locked) {
    return <ErrorText>Muitas tentativas incorretas. Tente novamente em {formatWait(secondsLeft)}.</ErrorText>;
  }
  return error ? <ErrorText>{error}</ErrorText> : null;
}

/** Disponível só para contas com e-mail (a conta migrada da versão de usuário único). */
function GoogleSection({ professional, onChange }: { professional: Professional; onChange: () => void }) {
  const db = useDatabase();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const email = professional.email!;

  async function handleLink() {
    setBusy(true);
    setError(null);
    const result = await linkGoogleAccount(email);
    if (result.status === 'linked') {
      await setGoogleLink(db, professional.id, { sub: result.sub, email: result.email });
      onChange();
    } else if (result.status === 'error') {
      setError(result.message);
    }
    setBusy(false);
  }

  async function handleUnlink() {
    await setGoogleLink(db, professional.id, null);
    onChange();
  }

  return (
    <Section title="Conta Google">
      {professional.googleSub ? (
        <>
          <ThemedText>Vinculada a {professional.googleEmail}</ThemedText>
          {professional.googleLinkedAt ? (
            <ThemedText type="small" themeColor="textSecondary">
              Desde {new Date(professional.googleLinkedAt).toLocaleDateString('pt-BR')}
            </ThemedText>
          ) : null}
          <Button title="Desvincular" variant="secondary" onPress={handleUnlink} />
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Vincule a conta Google do e-mail {email} para confirmar sua identidade. O acesso ao app
            continua sendo feito por usuário e senha. Requer internet.
          </ThemedText>
          <Button
            title="Vincular conta Google"
            onPress={handleLink}
            loading={busy}
            disabled={!isGoogleConfigured()}
          />
          {!isGoogleConfigured() ? (
            <ThemedText type="small" themeColor="textSecondary">
              Login com Google ainda não configurado neste build.
            </ThemedText>
          ) : null}
        </>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Section>
  );
}

function ChangePasswordSection() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout(account.id);

  async function handleSubmit() {
    setError(null);
    setSuccess(false);
    const passwordError = validatePassword(next);
    if (passwordError) return setError(passwordError);
    if (next !== confirm) return setError('As senhas não conferem.');
    setBusy(true);
    try {
      await vault.changePassword(db, account.id, current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setSuccess(true);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Alterar senha">
      <TextField label="Senha atual" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
      <TextField label="Nova senha" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
      <PasswordRequirements password={next} userInputs={[account.name, account.username]} />
      <TextField label="Confirmar nova senha" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
      {success ? <ThemedText type="small">Senha alterada.</ThemedText> : null}
      <LockoutOrError locked={locked} secondsLeft={secondsLeft} error={error} />
      <Button title="Alterar senha" onPress={handleSubmit} loading={busy} disabled={!current || locked} />
    </Section>
  );
}

function RecoveryCodeSection() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout(account.id);

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    try {
      setCode(await vault.regenerateRecoveryCode(db, account.id, password));
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <Section title="Código de recuperação">
      {code ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Novo código gerado. O anterior não funciona mais. Imprima ou anote antes de sair desta tela.
          </ThemedText>
          <RecoveryCodeCard code={code} />
          <Button title="Já guardei o novo código" variant="secondary" onPress={() => setCode(null)} />
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Gere um novo código se perdeu o anterior ou suspeita que alguém o viu.
          </ThemedText>
          <TextField label="Confirme sua senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
          <LockoutOrError locked={locked} secondsLeft={secondsLeft} error={error} />
          <Button title="Gerar novo código" onPress={handleGenerate} loading={busy} disabled={!password || locked} />
        </>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: Spacing.three, paddingBottom: Spacing.six },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.three },
  section: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
});
