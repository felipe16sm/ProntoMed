import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { BrandHeader } from '@/components/brand-header';
import {
  Button,
  ErrorText,
  FormScreen,
  KEYBOARD_OFFSET_WITH_SUGGESTIONS,
  TextField,
  errorMessage,
} from '@/components/form';
import { AccountPicker } from '@/components/professionals/account-picker';
import { ThemedText } from '@/components/themed-text';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { useVault } from '@/security/vault-context';
import type { AccountSummary } from '@/types/professional';

export default function LoginScreen() {
  const { accounts, unlockWithPassword } = useVault();
  // Com um só profissional cadastrado, ele já vem selecionado.
  const [selected, setSelected] = useState<AccountSummary | null>(
    accounts.length === 1 ? accounts[0] : null,
  );
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout(selected?.id ?? null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function handleSubmit() {
    if (!selected) {
      setError('Selecione seu usuário.');
      return;
    }
    if (!password) {
      setError('Informe sua senha.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await unlockWithPassword(selected.id, password);
    } catch (e) {
      handleError(e);
      setError(errorMessage(e));
      setPassword('');
      setSubmitting(false);
    }
  }

  return (
    <FormScreen keyboardOffset={KEYBOARD_OFFSET_WITH_SUGGESTIONS}>
      <BrandHeader subtitle="Entre para acessar os prontuários." />

      <AccountPicker
        accounts={accounts}
        selected={selected}
        onSelect={(account) => {
          setSelected(account);
          setError(null);
        }}
        onSubmit={() => setTimeout(() => passwordRef.current?.focus(), 50)}
      />
      <TextField
        ref={passwordRef}
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        autoFocus={accounts.length === 1}
      />

      {locked ? (
        <ErrorText>Muitas tentativas incorretas. Tente novamente em {formatWait(secondsLeft)}.</ErrorText>
      ) : error ? (
        <ErrorText>{error}</ErrorText>
      ) : null}

      <Button title="Entrar" onPress={handleSubmit} loading={submitting} disabled={locked} />

      <Link href="/recuperar-senha" asChild>
        <ThemedText type="linkPrimary" accessibilityRole="link">
          Esqueci minha senha
        </ThemedText>
      </Link>
    </FormScreen>
  );
}
