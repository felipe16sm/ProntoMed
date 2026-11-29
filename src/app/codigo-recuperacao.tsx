import { useState } from 'react';

import { Button, FormScreen, SwitchRow } from '@/components/form';
import { RecoveryCodeCard } from '@/components/recovery-code-card';
import { ThemedText } from '@/components/themed-text';
import { useVault } from '@/security/vault-context';

export default function CodigoRecuperacaoScreen() {
  const { pendingRecoveryCode, acknowledgeRecoveryCode, account } = useVault();
  const [saved, setSaved] = useState(false);

  if (!pendingRecoveryCode) return null;

  return (
    <FormScreen>
      <ThemedText type="subtitle">Código de recuperação</ThemedText>
      <ThemedText themeColor="textSecondary">
        {account ? `Este código é pessoal de ${account.name} (@${account.username}). ` : ''}É a única
        forma de recuperar o acesso se a senha for esquecida. Imprima ou anote em papel e guarde em
        local seguro, longe do celular. Ele não será exibido novamente.
      </ThemedText>

      <RecoveryCodeCard code={pendingRecoveryCode} />

      <SwitchRow
        label="Imprimi ou anotei o código e o guardei em local seguro"
        value={saved}
        onChange={setSaved}
      />

      <Button title="Continuar" onPress={acknowledgeRecoveryCode} disabled={!saved} />
    </FormScreen>
  );
}
