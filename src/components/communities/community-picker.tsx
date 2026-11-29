import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText, TextField } from '@/components/form';
import { Icon } from '@/components/icon';
import { SuggestionList } from '@/components/suggestion-list';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { CommunityRepositoryError, createCommunity } from '@/db/community-repository';
import { useCommunities } from '@/hooks/use-communities';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentAccount, useDatabase } from '@/security/vault-context';
import type { CommunityRef } from '@/types/community';
import { normalizeForSearch } from '@/utils/format';
import { validateCommunityName } from '@/validation/family';

const MAX_SUGGESTIONS = 5;

function familiesLabel(count: number) {
  return count === 1 ? '1 família' : `${count} famílias`;
}

/**
 * Escolha da comunidade (obrigatória para a família): busca nas comunidades cadastradas
 * enquanto se digita, com a opção de cadastrar uma nova ali mesmo.
 */
export function CommunityPicker({
  value,
  onChange,
  error,
}: {
  value: CommunityRef | null;
  onChange: (community: CommunityRef | null) => void;
  error?: string | null;
}) {
  const theme = useTheme();
  const db = useDatabase();
  const account = useCurrentAccount();
  const [query, setQuery] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const { communities } = useCommunities(query);

  async function handleCreate(name: string) {
    if (creating) return;
    const invalid = validateCommunityName(name);
    if (invalid) {
      setCreateError(invalid);
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const community = await createCommunity(db, { name }, account.id);
      onChange({ id: community.id, name: community.name });
      setQuery('');
    } catch (e) {
      setCreateError(
        e instanceof CommunityRepositoryError
          ? e.message
          : 'Não foi possível cadastrar a comunidade. Tente novamente.',
      );
    } finally {
      setCreating(false);
    }
  }

  if (value) {
    return (
      <View style={styles.field}>
        <ThemedText type="smallBold">Comunidade *</ThemedText>
        <View style={[styles.selected, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Icon name="community" size={22} color={theme.primary} />
          <ThemedText numberOfLines={1} style={styles.name}>
            {value.name}
          </ThemedText>
          <Pressable
            onPress={() => onChange(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Trocar comunidade">
            <ThemedText type="smallBold" themeColor="primary">
              Trocar
            </ThemedText>
          </Pressable>
        </View>
      </View>
    );
  }

  const typed = query.trim();
  const exact = communities.some((c) => normalizeForSearch(c.name) === normalizeForSearch(typed));

  return (
    <View style={styles.field}>
      <TextField
        label="Comunidade *"
        placeholder="Buscar comunidade pelo nome"
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setCreateError(null);
        }}
        error={error}
        autoCapitalize="words"
        autoComplete="off"
        importantForAutofill="no"
      />
      {typed ? (
        <SuggestionList
          items={[
            ...communities.slice(0, MAX_SUGGESTIONS).map((c) => ({
              key: c.id,
              title: c.name,
              subtitle: familiesLabel(c.familyCount),
              icon: 'community' as const,
              onPress: () => {
                onChange({ id: c.id, name: c.name });
                setQuery('');
              },
            })),
            ...(exact
              ? []
              : [
                  {
                    key: '__new__',
                    title: creating ? 'Cadastrando…' : `Cadastrar nova comunidade “${typed}”`,
                    icon: 'add' as const,
                    onPress: () => void handleCreate(typed),
                  },
                ]),
          ]}
        />
      ) : null}
      {createError ? <ErrorText>{createError}</ErrorText> : null}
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
  name: { flex: 1, fontWeight: 600 },
});
