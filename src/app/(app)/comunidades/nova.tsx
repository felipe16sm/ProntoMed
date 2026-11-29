import { router } from 'expo-router';
import { useState } from 'react';

import { Button, ErrorText, FormScreen, TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { CommunityRepositoryError, createCommunity } from '@/db/community-repository';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import { validateCommunityName } from '@/validation/family';

export default function NovaComunidadeScreen() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (saving) return;
    const invalid = validateCommunityName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const community = await createCommunity(db, { name }, account.id);
      // Abre a comunidade recém-criada para já cadastrar as famílias.
      router.replace({ pathname: '/comunidades/[id]', params: { id: community.id } });
    } catch (e) {
      if (e instanceof CommunityRepositoryError && e.code === 'DUPLICATE_NAME') {
        setError(e.message);
      } else {
        setFormError('Não foi possível cadastrar a comunidade. Tente novamente.');
      }
      setSaving(false);
    }
  }

  return (
    <FormScreen withHeader>
      <TextField
        label="Nome da comunidade *"
        placeholder="Ex.: Vila das Peças"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError(null);
        }}
        error={error}
        autoCapitalize="words"
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Comunidade é a região de atendimento (uma vila, aldeia, praia…). O nome não pode se repetir.
      </ThemedText>
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar comunidade" onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}
