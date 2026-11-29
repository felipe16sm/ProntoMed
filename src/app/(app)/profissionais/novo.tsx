import { router } from 'expo-router';
import { useState } from 'react';

import {
  Button,
  ErrorText,
  FormScreen,
  FormSection,
  SwitchRow,
  TextField,
  errorMessage,
} from '@/components/form';
import { ProfessionalFormFields } from '@/components/professionals/professional-form-fields';
import { RecoveryCodeCard } from '@/components/recovery-code-card';
import { ThemedText } from '@/components/themed-text';
import { formatWait, useLockout } from '@/hooks/use-lockout';
import { VaultError, createAccount } from '@/security/vault';
import { useCurrentAccount, useDatabase, useVault } from '@/security/vault-context';
import type { AccountSummary } from '@/types/professional';
import {
  EMPTY_PROFESSIONAL_FORM,
  validateProfessionalForm,
  type ProfessionalFormErrors,
  type ProfessionalFormValues,
} from '@/validation/professional';

/**
 * Cadastro de um novo profissional por alguém da equipe. O novo profissional define a própria
 * senha; quem está logado confirma a sua para autorizar (é preciso a chave do banco).
 */
export default function NovoProfissionalScreen() {
  const db = useDatabase();
  const creator = useCurrentAccount();
  const { accounts, refreshAccounts } = useVault();
  const [values, setValues] = useState<ProfessionalFormValues>(EMPTY_PROFESSIONAL_FORM);
  const [errors, setErrors] = useState<ProfessionalFormErrors>({});
  const [creatorPassword, setCreatorPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ account: AccountSummary; recoveryCode: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const { locked, secondsLeft, handleError } = useLockout(creator.id);

  async function handleSave() {
    if (saving) return;
    setFormError(null);
    const result = validateProfessionalForm(
      values,
      accounts.map((a) => a.username),
    );
    if (!result.ok) {
      setErrors(result.errors);
      setFormError('Revise os campos destacados.');
      return;
    }
    if (!creatorPassword) {
      setFormError(`Informe a senha de ${creator.name} para autorizar o cadastro.`);
      return;
    }
    setSaving(true);
    try {
      setCreated(await createAccount(db, creator.id, creatorPassword, result.data));
      await refreshAccounts();
    } catch (e) {
      handleError(e);
      if (e instanceof VaultError && e.code === 'USERNAME_TAKEN') {
        setErrors((prev) => ({ ...prev, username: e.message }));
      } else {
        setFormError(errorMessage(e));
      }
    } finally {
      setCreatorPassword('');
      setSaving(false);
    }
  }

  if (created) {
    return (
      <FormScreen withHeader>
        <ThemedText type="subtitle">Profissional cadastrado</ThemedText>
        <ThemedText themeColor="textSecondary">
          {created.account.name} já pode entrar com o usuário{' '}
          <ThemedText type="smallBold">@{created.account.username}</ThemedText>.
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Este é o código de recuperação pessoal de {created.account.name}. Entregue-o a essa pessoa
          (impresso ou anotado): é a única forma de ela recuperar o acesso se esquecer a senha. Ele
          não será exibido novamente.
        </ThemedText>
        <RecoveryCodeCard code={created.recoveryCode} />
        <SwitchRow label="O código foi entregue e guardado em local seguro" value={saved} onChange={setSaved} />
        <Button title="Concluir" onPress={() => router.back()} disabled={!saved} />
      </FormScreen>
    );
  }

  return (
    <FormScreen withHeader>
      <ThemedText themeColor="textSecondary">
        Entregue o aparelho ao novo profissional para que ele mesmo preencha os dados e defina a
        própria senha.
      </ThemedText>

      <ProfessionalFormFields
        values={values}
        errors={errors}
        onChange={(next, changed) => {
          setValues(next);
          if (errors[changed]) setErrors((e) => ({ ...e, [changed]: undefined }));
        }}
      />

      <FormSection title="Autorização">
        <ThemedText type="small" themeColor="textSecondary">
          Para concluir, {creator.name} confirma a própria senha.
        </ThemedText>
        <TextField
          label={`Senha de ${creator.name}`}
          value={creatorPassword}
          onChangeText={setCreatorPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          returnKeyType="done"
          onSubmitEditing={handleSave}
        />
        {locked ? (
          <ErrorText>Muitas tentativas incorretas. Tente novamente em {formatWait(secondsLeft)}.</ErrorText>
        ) : null}
      </FormSection>

      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar profissional" onPress={handleSave} loading={saving} disabled={locked} />
    </FormScreen>
  );
}
