import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { BrandHeader } from '@/components/brand-header';
import {
  Button,
  ErrorText,
  FormScreen,
  PasswordRequirements,
  TextField,
  errorMessage,
} from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { validateEmail, validateName, validatePassword } from '@/security/validation';
import { useVault } from '@/security/vault-context';

type Errors = Partial<Record<'nome' | 'email' | 'password' | 'confirm', string | null>>;

export default function CadastroScreen() {
  const { register } = useVault();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  async function handleSubmit() {
    const next: Errors = {
      nome: validateName(nome),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: password === confirm ? null : 'As senhas não conferem.',
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      await register({ nome, email, password });
    } catch (error) {
      setFormError(errorMessage(error));
      setSubmitting(false);
    }
  }

  return (
    <FormScreen>
      <BrandHeader />
      <ThemedText type="subtitle">Cadastro</ThemedText>
      <ThemedText themeColor="textSecondary">
        Crie o acesso do médico responsável. Os dados ficam somente neste aparelho, criptografados
        com uma chave protegida pela sua senha.
      </ThemedText>

      <TextField
        label="Nome do médico *"
        value={nome}
        onChangeText={setNome}
        error={errors.nome}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
        label="E-mail (usuário) *"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Senha *"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <PasswordRequirements password={password} userInputs={[nome, email]} />
      <TextField
        ref={confirmRef}
        label="Confirmar senha *"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
      />

      <ThemedText type="small" themeColor="textSecondary">
        Importante: não existe servidor. Se você esquecer a senha, só será possível recuperar o
        acesso com o código de recuperação exibido no próximo passo.
      </ThemedText>

      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar" onPress={handleSubmit} loading={submitting} />
    </FormScreen>
  );
}
