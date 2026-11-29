import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TextField } from '@/components/form';
import { PatientAvatar } from '@/components/patients/patient-avatar';
import { TestBadge } from '@/components/test-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { professionLabel, type AccountSummary } from '@/types/professional';
import { normalizeForSearch } from '@/utils/format';

const MAX_SUGGESTIONS = 5;

function matches(account: AccountSummary, query: string) {
  const q = normalizeForSearch(query).replace(/^@/, '');
  return (
    normalizeForSearch(account.name).includes(q) || account.username.includes(q.replace(/\s+/g, ''))
  );
}

/**
 * Campo "Usuário" com autocompletar: sugere profissionais pelo nome ou usuário
 * enquanto se digita. Depois de escolhido, mostra o profissional com a opção de trocar.
 */
export function AccountPicker({
  accounts,
  selected,
  onSelect,
  onSubmit,
  error,
}: {
  accounts: AccountSummary[];
  selected: AccountSummary | null;
  onSelect: (account: AccountSummary | null) => void;
  /** Chamado ao confirmar a escolha pelo teclado (ex.: focar a senha). */
  onSubmit?: () => void;
  error?: string | null;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const suggestions = useMemo(
    () => (query.trim() ? accounts.filter((a) => matches(a, query)).slice(0, MAX_SUGGESTIONS) : []),
    [accounts, query],
  );

  function choose(account: AccountSummary) {
    setQuery('');
    onSelect(account);
    onSubmit?.();
  }

  function handleSubmitEditing() {
    // Usuário digitado por completo, ou uma única sugestão: escolhe direto.
    const exact = accounts.find((a) => a.username === query.trim().toLowerCase().replace(/^@/, ''));
    const pick = exact ?? (suggestions.length === 1 ? suggestions[0] : null);
    if (pick) choose(pick);
  }

  if (selected) {
    return (
      <View style={styles.field}>
        <ThemedText type="smallBold">Usuário</ThemedText>
        <View style={[styles.selected, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <PatientAvatar name={selected.name} size={40} />
          <View style={styles.info}>
            <ThemedText numberOfLines={1} style={styles.name}>
              {selected.name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {professionLabel(selected.profession)} · @{selected.username}
            </ThemedText>
            <TestBadge show={selected.isTest ?? false} />
          </View>
          <Pressable
            onPress={() => onSelect(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Trocar usuário">
            <ThemedText type="smallBold" themeColor="primary">
              Trocar
            </ThemedText>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <TextField
        label="Usuário"
        placeholder="Digite seu nome ou usuário"
        value={query}
        onChangeText={setQuery}
        error={error}
        autoCapitalize="none"
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="next"
        onSubmitEditing={handleSubmitEditing}
        submitBehavior="submit"
        accessibilityHint="As sugestões aparecem abaixo enquanto você digita"
      />
      {query.trim() ? (
        <View
          style={[styles.suggestions, { borderColor: theme.border, backgroundColor: theme.background }]}
          accessibilityRole="list">
          {suggestions.length > 0 ? (
            suggestions.map((account, index) => (
              <Pressable
                key={account.id}
                onPress={() => choose(account)}
                accessibilityRole="button"
                accessibilityLabel={`${account.name}, ${professionLabel(account.profession)}`}
                android_ripple={{ color: theme.backgroundSelected }}
                style={[
                  styles.suggestion,
                  index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
                ]}>
                <PatientAvatar name={account.name} size={36} />
                <View style={styles.info}>
                  <ThemedText numberOfLines={1} style={styles.name}>
                    {account.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {professionLabel(account.profession)} · @{account.username}
                  </ThemedText>
                  <TestBadge show={account.isTest ?? false} />
                </View>
              </Pressable>
            ))
          ) : (
            <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
              Nenhum profissional encontrado.
            </ThemedText>
          )}
        </View>
      ) : null}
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
  suggestions: { borderWidth: 1, borderRadius: Spacing.two, overflow: 'hidden' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: 56,
  },
  empty: { padding: Spacing.three },
});
