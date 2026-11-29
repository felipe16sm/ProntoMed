import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { ChipGroup } from '@/components/chip-group';
import { FormSection, PasswordRequirements, TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { PROFESSIONS } from '@/types/professional';
import {
  normalizeUsername,
  suggestUsername,
  type ProfessionalFormErrors,
  type ProfessionalFormValues,
} from '@/validation/professional';

/**
 * Campos do cadastro de profissional (primeiro acesso e cadastro pela equipe).
 * O usuário é sugerido a partir do nome até que seja editado manualmente.
 */
export function ProfessionalFormFields({
  values,
  errors,
  onChange,
  onSubmitLast,
}: {
  values: ProfessionalFormValues;
  errors: ProfessionalFormErrors;
  onChange: (values: ProfessionalFormValues, changed: keyof ProfessionalFormValues) => void;
  onSubmitLast?: () => void;
}) {
  const [usernameEdited, setUsernameEdited] = useState(false);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  function set<K extends keyof ProfessionalFormValues>(key: K, value: ProfessionalFormValues[K]) {
    const next = { ...values, [key]: value };
    if (key === 'name' && !usernameEdited) next.username = suggestUsername(String(value));
    onChange(next, key);
  }

  return (
    <>
      <FormSection title="Identificação">
        <TextField
          label="Nome completo *"
          value={values.name}
          onChangeText={(v) => set('name', v)}
          error={errors.name}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => usernameRef.current?.focus()}
          submitBehavior="submit"
        />
        <ChipGroup
          label="Área de atuação *"
          options={PROFESSIONS}
          value={values.profession}
          onChange={(v) => set('profession', v)}
          error={errors.profession}
        />
      </FormSection>

      <FormSection title="Acesso">
        <TextField
          ref={usernameRef}
          label="Usuário *"
          value={values.username}
          onChangeText={(v) => {
            setUsernameEdited(true);
            set('username', normalizeUsername(v));
          }}
          error={errors.username}
          autoCapitalize="none"
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          submitBehavior="submit"
        />
        <ThemedText type="small" themeColor="textSecondary">
          Usado para entrar no app. Ex.: ana.souza
        </ThemedText>
        <TextField
          ref={passwordRef}
          label="Senha *"
          value={values.password}
          onChangeText={(v) => set('password', v)}
          error={errors.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          submitBehavior="submit"
        />
        <PasswordRequirements password={values.password} userInputs={[values.name, values.username]} />
        <TextField
          ref={confirmRef}
          label="Confirmar senha *"
          value={values.confirm}
          onChangeText={(v) => set('confirm', v)}
          error={errors.confirm}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={onSubmitLast}
        />
      </FormSection>
    </>
  );
}
