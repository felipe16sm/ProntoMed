import { useState } from 'react';

import {
  Button,
  ErrorText,
  FormScreen,
  PasswordRequirements,
  TextField,
  errorMessage,
} from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { formatRecoveryCode, isRecoveryCodeWellFormed } from '@/security/recovery-code';
import { validatePassword } from '@/security/validation';
import { useVault } from '@/security/vault-context';

export default function RecuperarSenhaScreen() {
  const { resetPasswordWithRecoveryCode, email } = useVault();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout();

  async function handleSubmit() {
    setError(null);
    if (!isRecoveryCodeWellFormed(code)) {
      setError('O código de recuperação deve ter 24 caracteres (6 grupos de 4).');
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) return setError(passwordError);
    if (password !== confirm) return setError('As senhas não conferem.');

    setSubmitting(true);
    try {
      await resetPasswordWithRecoveryCode(code, password);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
      setSubmitting(false);
    }
  }

  return (
    <FormScreen>
      <ThemedText themeColor="textSecondary">
        Informe o código de recuperação que você imprimiu no cadastro e defina uma nova senha. Depois
        disso, um novo código será gerado e o atual deixará de funcionar.
      </ThemedText>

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
      <PasswordRequirements password={password} userInputs={email ? [email] : []} />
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
