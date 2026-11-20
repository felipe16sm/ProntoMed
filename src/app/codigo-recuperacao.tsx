import { useEffect, useState } from 'react';

import { Button, ErrorText, FormScreen, SwitchRow, errorMessage } from '@/components/form';
import { RecoveryCodeCard } from '@/components/recovery-code-card';
import { ThemedText } from '@/components/themed-text';
import { isBiometricsAvailable } from '@/security/vault';
import { useVault } from '@/security/vault-context';

export default function CodigoRecuperacaoScreen() {
  const { pendingRecoveryCode, acknowledgeRecoveryCode, biometricsEnabled } = useVault();
  const [saved, setSaved] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [enableBio, setEnableBio] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    isBiometricsAvailable().then(setBiometricsAvailable);
  }, []);

  if (!pendingRecoveryCode) return null;
  const offerBiometrics = biometricsAvailable && !biometricsEnabled;

  async function handleContinue() {
    setBusy(true);
    setError(null);
    try {
      await acknowledgeRecoveryCode({ enableBiometrics: offerBiometrics && enableBio });
    } catch (e) {
      setError(`Não foi possível ativar a biometria: ${errorMessage(e)}`);
      setEnableBio(false);
      setBusy(false);
    }
  }

  return (
    <FormScreen>
      <ThemedText type="subtitle">Código de recuperação</ThemedText>
      <ThemedText themeColor="textSecondary">
        Este código é a única forma de recuperar o acesso se você esquecer sua senha. Imprima ou
        anote em papel e guarde em local seguro, longe do celular. Ele não será exibido novamente.
      </ThemedText>

      <RecoveryCodeCard code={pendingRecoveryCode} />

      <SwitchRow
        label="Imprimi ou anotei o código e o guardei em local seguro"
        value={saved}
        onChange={setSaved}
      />
      {offerBiometrics ? (
        <SwitchRow label="Ativar desbloqueio por biometria" value={enableBio} onChange={setEnableBio} />
      ) : null}

      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button title="Continuar" onPress={handleContinue} disabled={!saved} loading={busy} />
    </FormScreen>
  );
}
