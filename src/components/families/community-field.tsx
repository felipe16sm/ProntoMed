import { View } from 'react-native';

import { TextField } from '@/components/form';
import { SuggestionList } from '@/components/suggestion-list';
import { Spacing } from '@/constants/theme';
import { useCommunities } from '@/hooks/use-families';
import { normalizeForSearch } from '@/utils/format';

const MAX_SUGGESTIONS = 5;

/**
 * Comunidade: texto livre com sugestões das comunidades já usadas,
 * para evitar grafias diferentes para o mesmo lugar.
 */
export function CommunityField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}) {
  const communities = useCommunities();
  const term = normalizeForSearch(value);
  // Sugere enquanto há texto digitado que ainda não corresponde exatamente a uma comunidade.
  const exact = communities.some((c) => normalizeForSearch(c) === term);
  const suggestions =
    term && !exact
      ? communities.filter((c) => normalizeForSearch(c).includes(term)).slice(0, MAX_SUGGESTIONS)
      : [];

  return (
    <View style={{ gap: Spacing.one }}>
      <TextField
        label="Comunidade *"
        placeholder="Nome da comunidade"
        value={value}
        onChangeText={onChange}
        error={error}
        autoCapitalize="words"
        autoComplete="off"
        importantForAutofill="no"
      />
      {suggestions.length > 0 ? (
        <SuggestionList
          items={suggestions.map((c) => ({ key: c, title: c, icon: 'home', onPress: () => onChange(c) }))}
        />
      ) : null}
    </View>
  );
}
