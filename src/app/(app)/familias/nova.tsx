import { router } from 'expo-router';
import { useState } from 'react';

import { CommunityField } from '@/components/families/community-field';
import { Button, ErrorText, FormScreen, TextField } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { FamilyRepositoryError, createFamily } from '@/db/family-repository';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import { validateFamilyForm, type FamilyFormErrors } from '@/validation/family';

export default function NovaFamiliaScreen() {
  const db = useDatabase();
  const account = useCurrentAccount();
  const [code, setCode] = useState('');
  const [community, setCommunity] = useState('');
  const [errors, setErrors] = useState<FamilyFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (saving) return;
    const result = validateFamilyForm({ code, community });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const family = await createFamily(db, result.data, account.id);
      // Abre a família recém-criada para já cadastrar os membros.
      router.replace({ pathname: '/familias/[id]', params: { id: family.id } });
    } catch (e) {
      if (e instanceof FamilyRepositoryError && e.code === 'DUPLICATE_CODE') {
        setErrors({ code: e.message });
      } else {
        setFormError('Não foi possível cadastrar a família. Tente novamente.');
      }
      setSaving(false);
    }
  }

  return (
    <FormScreen withHeader>
      <TextField
        label="Identificador da família *"
        placeholder="Ex.: Família 12"
        value={code}
        onChangeText={(v) => {
          setCode(v);
          if (errors.code) setErrors((e) => ({ ...e, code: undefined }));
        }}
        error={errors.code}
        autoComplete="off"
        importantForAutofill="no"
      />
      <ThemedText type="small" themeColor="textSecondary">
        Use o mesmo identificador da ficha em papel. Ele não pode se repetir.
      </ThemedText>
      <CommunityField value={community} onChange={setCommunity} error={errors.community} />
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar família" onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}
