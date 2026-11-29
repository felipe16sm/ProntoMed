import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CommunityPicker } from '@/components/communities/community-picker';
import { Button, ErrorText, TextField } from '@/components/form';
import { Icon } from '@/components/icon';
import { SuggestionList } from '@/components/suggestion-list';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { FamilyRepositoryError, createFamily } from '@/db/family-repository';
import { useFamilies } from '@/hooks/use-families';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import type { CommunityRef } from '@/types/community';
import type { FamilyRef } from '@/types/family';
import { validateFamilyForm, type FamilyFormErrors } from '@/validation/family';


const MAX_SUGGESTIONS = 5;

function membersLabel(count: number) {
  return count === 1 ? '1 membro' : `${count} membros`;
}

/**
 * Seleção da família do paciente: busca por identificador ou comunidade enquanto se digita,
 * com a opção de cadastrar uma família nova ali mesmo.
 */
export function FamilyPicker({
  value,
  onChange,
}: {
  value: FamilyRef | null;
  onChange: (family: FamilyRef | null) => void;
}) {
  const theme = useTheme();
  const db = useDatabase();
  const account = useCurrentAccount();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState('');
  const [community, setCommunity] = useState<CommunityRef | null>(null);
  const [errors, setErrors] = useState<FamilyFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { families } = useFamilies(query);

  function startCreating() {
    setCode(query.trim());
    setCommunity(null);
    setErrors({});
    setFormError(null);
    setCreating(true);
  }

  async function handleCreate() {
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
      onChange({ id: family.id, code: family.code, community: family.community });
      setCreating(false);
      setQuery('');
    } catch (e) {
      if (e instanceof FamilyRepositoryError && e.code === 'DUPLICATE_CODE') {
        setErrors({ code: e.message });
      } else {
        setFormError('Não foi possível cadastrar a família. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (value) {
    return (
      <View style={styles.field}>
        <ThemedText type="smallBold">Família</ThemedText>
        <View style={[styles.selected, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Icon name="home" size={22} color={theme.primary} />
          <View style={styles.info}>
            <ThemedText numberOfLines={1} style={styles.name}>
              {value.code}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {value.community ?? 'Comunidade não informada'}
            </ThemedText>
          </View>
          <Pressable
            onPress={() => onChange(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Remover família do paciente">
            <ThemedText type="smallBold" themeColor="primary">
              Trocar
            </ThemedText>
          </Pressable>
        </View>
      </View>
    );
  }

  if (creating) {
    return (
      <View style={[styles.createBox, { borderColor: theme.border }]}>
        <ThemedText type="smallBold">Nova família</ThemedText>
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
        <CommunityPicker
          value={community}
          onChange={(c) => {
            setCommunity(c);
            if (errors.community) setErrors((e) => ({ ...e, community: undefined }));
          }}
          error={errors.community}
        />
        {formError ? <ErrorText>{formError}</ErrorText> : null}
        <Button title="Cadastrar família" onPress={handleCreate} loading={saving} />
        <Button title="Cancelar" variant="secondary" onPress={() => setCreating(false)} />
      </View>
    );
  }

  const typed = query.trim();
  const suggestions = typed ? families.slice(0, MAX_SUGGESTIONS) : [];

  return (
    <View style={styles.field}>
      <TextField
        label="Família"
        placeholder="Buscar pelo identificador ou comunidade"
        value={query}
        onChangeText={setQuery}
        autoComplete="off"
        importantForAutofill="no"
      />
      {typed ? (
        <SuggestionList
          items={[
            ...suggestions.map((f) => ({
              key: f.id,
              title: f.code,
              subtitle: [f.community, membersLabel(f.memberCount)].filter(Boolean).join(' · '),
              icon: 'home' as const,
              onPress: () => {
                onChange({ id: f.id, code: f.code, community: f.community });
                setQuery('');
              },
            })),
            {
              key: '__new__',
              title: `Cadastrar nova família “${typed}”`,
              icon: 'add' as const,
              onPress: startCreating,
            },
          ]}
        />
      ) : (
        <Pressable onPress={startCreating} hitSlop={8} accessibilityRole="button" style={styles.link}>
          <ThemedText type="smallBold" themeColor="primary">
            + Cadastrar nova família
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.one },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  info: { flex: 1, gap: Spacing.half },
  name: { fontWeight: 600 },
  createBox: { gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.two, borderWidth: 1 },
  link: { alignSelf: 'flex-start', paddingVertical: Spacing.one },
});
