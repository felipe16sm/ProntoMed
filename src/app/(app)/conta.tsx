import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Button,
  ErrorText,
  PasswordRequirements,
  SwitchRow,
  TextField,
  errorMessage,
} from '@/components/form';
import { RecoveryCodeCard } from '@/components/recovery-code-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { getMedico, setGoogleLink, type Medico } from '@/db/medico-repository';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { useMedico } from '@/hooks/use-medico';
import { isGoogleConfigured, linkGoogleAccount } from '@/security/google-link';
import { validatePassword } from '@/security/validation';
import * as vault from '@/security/vault';
import { useDatabase, useVault } from '@/security/vault-context';

export default function ContaScreen() {
  const db = useDatabase();
  const { lock } = useVault();
  const [medico, setMedico] = useState<Medico | null>(null);

  const [version, setVersion] = useState(0);
  const reload = useCallback(async () => setVersion((v) => v + 1), []);

  useEffect(() => {
    let active = true;
    getMedico(db).then((m) => {
      if (active) setMedico(m);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <Section title="Médico">
            <ThemedText>{medico?.nome ?? '…'}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {medico?.email}
            </ThemedText>
          </Section>

          <BiometricsSection />
          {medico ? <GoogleSection medico={medico} onChange={reload} /> : null}
          <ChangePasswordSection />
          <RecoveryCodeSection />

          <Button title="Bloquear agora" variant="danger" onPress={() => void lock()} />
        </View>
      </ScrollView>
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

function BiometricsSection() {
  const { biometricsEnabled, refreshBiometrics } = useVault();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout();

  useEffect(() => {
    vault.isBiometricsAvailable().then(setAvailable);
  }, []);

  async function handleToggle(value: boolean) {
    setError(null);
    if (value) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    await vault.disableBiometrics();
    await refreshBiometrics();
  }

  async function handleEnable() {
    setBusy(true);
    setError(null);
    try {
      await vault.enableBiometricsWithPassword(password);
      await refreshBiometrics();
      setConfirming(false);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <Section title="Biometria">
      <SwitchRow
        label="Desbloquear com biometria"
        value={biometricsEnabled || confirming}
        onChange={handleToggle}
        disabled={available === false && !biometricsEnabled}
      />
      {available === false && !biometricsEnabled ? (
        <ThemedText type="small" themeColor="textSecondary">
          Nenhuma biometria forte cadastrada neste aparelho.
        </ThemedText>
      ) : null}
      {confirming ? (
        <>
          <TextField
            label="Confirme sua senha"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
          />
          <Button title="Ativar biometria" onPress={handleEnable} loading={busy} disabled={!password || locked} />
        </>
      ) : null}
      <LockoutOrError locked={locked} secondsLeft={secondsLeft} error={error} />
    </Section>
  );
}

function GoogleSection({ medico, onChange }: { medico: Medico; onChange: () => Promise<void> }) {
  const db = useDatabase();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLink() {
    setBusy(true);
    setError(null);
    const result = await linkGoogleAccount(medico.email);
    if (result.status === 'linked') {
      await setGoogleLink(db, { sub: result.sub, email: result.email });
      await onChange();
    } else if (result.status === 'error') {
      setError(result.message);
    }
    setBusy(false);
  }

  async function handleUnlink() {
    await setGoogleLink(db, null);
    await onChange();
  }

  return (
    <Section title="Conta Google">
      {medico.googleSub ? (
        <>
          <ThemedText>Vinculada a {medico.googleEmail}</ThemedText>
          {medico.googleVinculadoEm ? (
            <ThemedText type="small" themeColor="textSecondary">
              Desde {new Date(medico.googleVinculadoEm).toLocaleDateString('pt-BR')}
            </ThemedText>
          ) : null}
          <Button title="Desvincular" variant="secondary" onPress={handleUnlink} />
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Vincule a conta Google do e-mail {medico.email} para confirmar sua identidade. O desbloqueio
            do app continua sendo feito pela senha ou biometria. Requer internet.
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
  const { email } = useVault();
  const medico = useMedico();
  const userInputs = [email, medico?.nome].filter((v): v is string => Boolean(v));
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout();

  async function handleSubmit() {
    setError(null);
    setSuccess(false);
    const passwordError = validatePassword(next);
    if (passwordError) return setError(passwordError);
    if (next !== confirm) return setError('As senhas não conferem.');
    setBusy(true);
    try {
      await vault.changePassword(current, next);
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
      <PasswordRequirements password={next} userInputs={userInputs} />
      <TextField label="Confirmar nova senha" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
      {success ? <ThemedText type="small">Senha alterada.</ThemedText> : null}
      <LockoutOrError locked={locked} secondsLeft={secondsLeft} error={error} />
      <Button title="Alterar senha" onPress={handleSubmit} loading={busy} disabled={!current || locked} />
    </Section>
  );
}

function RecoveryCodeSection() {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout();

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    try {
      setCode(await vault.regenerateRecoveryCode(password));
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
