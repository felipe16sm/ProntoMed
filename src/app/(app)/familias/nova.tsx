import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { CommunityPicker } from '@/components/communities/community-picker';
import {
  Button,
  ErrorText,
  FormScreen,
  KEYBOARD_OFFSET_WITH_SUGGESTIONS,
  TextField,
} from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { getCommunity } from '@/db/community-repository';
import { FamilyRepositoryError, createFamily } from '@/db/family-repository';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import type { CommunityRef } from '@/types/community';
import { validateFamilyForm, type FamilyFormErrors } from '@/validation/family';

/** Cadastro de família. Com `?communityId=`, já vem com a comunidade escolhida. */
export default function NovaFamiliaScreen() {
  const { communityId } = useLocalSearchParams<{ communityId?: string }>();
  const db = useDatabase();
  const account = useCurrentAccount();
  const [code, setCode] = useState('');
  const [community, setCommunity] = useState<CommunityRef | null>(null);
  const [errors, setErrors] = useState<FamilyFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Pré-seleciona a comunidade quando o cadastro vem da tela da comunidade.
  useEffect(() => {
    if (!communityId) return;
    let active = true;
    getCommunity(db, communityId).then((c) => {
      if (active && c) setCommunity({ id: c.id, name: c.name });
    });
    return () => {
      active = false;
    };
  }, [db, communityId]);

  async function handleSave() {
    if (saving) return;
    const result = validateFamilyForm({ code, communityId: community?.id ?? null });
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
    <FormScreen withHeader keyboardOffset={KEYBOARD_OFFSET_WITH_SUGGESTIONS}>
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
      <CommunityPicker
        value={community}
        onChange={(c) => {
          setCommunity(c);
          if (errors.community) setErrors((e) => ({ ...e, community: undefined }));
        }}
        error={errors.community}
      />
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar família" onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}
