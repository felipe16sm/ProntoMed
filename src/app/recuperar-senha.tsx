import { useState } from 'react';

import {
  Button,
  ErrorText,
  FormScreen,
  KEYBOARD_OFFSET_WITH_SUGGESTIONS,
  PasswordRequirements,
  TextField,
  errorMessage,
} from '@/components/form';
import { AccountPicker } from '@/components/professionals/account-picker';
import { ThemedText } from '@/components/themed-text';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { formatRecoveryCode, isRecoveryCodeWellFormed } from '@/security/recovery-code';
import { validatePassword } from '@/security/validation';
import { useVault } from '@/security/vault-context';
import type { AccountSummary } from '@/types/professional';

export default function RecuperarSenhaScreen() {
  const { resetPasswordWithRecoveryCode, accounts } = useVault();
  const [selected, setSelected] = useState<AccountSummary | null>(
    accounts.length === 1 ? accounts[0] : null,
  );
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout(selected?.id ?? null);

  async function handleSubmit() {
    setError(null);
    if (!selected) {
      setError('Selecione seu usuário.');
      return;
    }
    if (!isRecoveryCodeWellFormed(code)) {
      setError('O código de recuperação deve ter 24 caracteres (6 grupos de 4).');
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) return setError(passwordError);
    if (password !== confirm) return setError('As senhas não conferem.');

    setSubmitting(true);
    try {
      await resetPasswordWithRecoveryCode(selected.id, code, password);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
      setSubmitting(false);
    }
  }

  return (
    <FormScreen keyboardOffset={KEYBOARD_OFFSET_WITH_SUGGESTIONS}>
      <ThemedText themeColor="textSecondary">
        Escolha seu usuário, informe o código de recuperação que você recebeu no seu cadastro e
        defina uma nova senha. Depois disso, um novo código será gerado e o atual deixará de
        funcionar.
      </ThemedText>

      <AccountPicker accounts={accounts} selected={selected} onSelect={setSelected} />

      <TextField
        label="Código de recuperação"
        value={code}
        onChangeText={(v) => setCode(v.toUpperCase())}
        onBlur={() => isRecoveryCodeWellFormed(code) && setCode(formatRecoveryCode(code))}
        autoCapitalize="characters"
        autoComplete="off"
        importantForAutofill="no"
        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
      />
      <TextField
        label="Nova senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <PasswordRequirements
        password={password}
        userInputs={selected ? [selected.name, selected.username] : []}
      />
      <TextField
        label="Confirmar nova senha"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={handleSubmit}
      />

      {locked ? (
        <ErrorText>Muitas tentativas incorretas. Tente novamente em {formatWait(secondsLeft)}.</ErrorText>
      ) : error ? (
        <ErrorText>{error}</ErrorText>
      ) : null}
      <Button title="Redefinir senha" onPress={handleSubmit} loading={submitting} disabled={locked} />
    </FormScreen>
  );
}
