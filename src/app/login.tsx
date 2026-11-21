import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { BrandHeader } from '@/components/brand-header';
import { Button, ErrorText, FormScreen, TextField, errorMessage } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { VaultError } from '@/security/vault';
import { useVault } from '@/security/vault-context';

export default function LoginScreen() {
  const { unlockWithPassword, unlockWithBiometrics, biometricsEnabled } = useVault();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout();
  const autoPrompted = useRef(false);

  async function handleBiometrics(automatic = false) {
    setError(null);
    try {
      await unlockWithBiometrics();
    } catch (e) {
      // No prompt automático, cancelar não deve exibir erro; a chave invalidada sempre é explicada.
      const cancelledAuto = automatic && e instanceof VaultError && e.code === 'BIOMETRIC_FAILED';
      if (!cancelledAuto) setError(errorMessage(e));
    }
  }

  // Oferece a biometria automaticamente uma vez ao abrir a tela.
  useEffect(() => {
    if (biometricsEnabled && !autoPrompted.current) {
      autoPrompted.current = true;
      void handleBiometrics(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometricsEnabled]);

  async function handleSubmit() {
    if (!password) {
      setError('Informe sua senha.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await unlockWithPassword(password);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
      setPassword('');
      setSubmitting(false);
    }
  }

  return (
    <FormScreen>
      <BrandHeader subtitle="Entre para desbloquear os prontuários." />

      <TextField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        autoFocus={!biometricsEnabled}
      />

      {locked ? (
        <ErrorText>Muitas tentativas incorretas. Tente novamente em {formatWait(secondsLeft)}.</ErrorText>
      ) : error ? (
        <ErrorText>{error}</ErrorText>
      ) : null}

      <Button title="Entrar" onPress={handleSubmit} loading={submitting} disabled={locked} />
      {biometricsEnabled ? (
        <Button title="Entrar com biometria" variant="secondary" onPress={() => handleBiometrics()} />
      ) : null}

      <Link href="/recuperar-senha" asChild>
        <ThemedText type="linkPrimary" accessibilityRole="link">
          Esqueci minha senha
        </ThemedText>
      </Link>
    </FormScreen>
  );
}
