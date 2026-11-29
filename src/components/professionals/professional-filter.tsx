import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type FilterProfessional = { id: string; name: string };

/** Nome curto para o filtro: primeiro e último nome ("Ana Paula Souza" → "Ana Souza"). */
function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : parts[0];
}

/**
 * Filtro por profissional em opções roláveis: "Todos", "Você" e os demais em ordem alfabética.
 * `value` null = todos.
 */
export function ProfessionalFilter({
  professionals,
  currentId,
  value,
  onChange,
}: {
  professionals: FilterProfessional[];
  currentId: string;
  value: string | null;
  onChange: (professionalId: string | null) => void;
}) {
  const theme = useTheme();
  const others = professionals
    .filter((p) => p.id !== currentId)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const options: { id: string | null; label: string }[] = [
    { id: null, label: 'Todos' },
    ...(professionals.some((p) => p.id === currentId) ? [{ id: currentId, label: 'Você' }] : []),
    ...others.map((p) => ({ id: p.id, label: shortName(p.name) })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel="Filtrar por profissional"
      keyboardShouldPersistTaps="handled">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id ?? 'all'}
            onPress={() => onChange(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[
              styles.chip,
              {
                borderColor: selected ? theme.primary : theme.border,
                backgroundColor: selected ? theme.primarySoft : theme.background,
              },
            ]}>
            <ThemedText
              type="small"
              numberOfLines={1}
              style={{ color: selected ? theme.primary : theme.text, fontWeight: selected ? 700 : 500 }}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Sem isso a ScrollView horizontal cresce e disputa espaço com a lista abaixo.
  scroll: { flexGrow: 0 },
  row: { gap: Spacing.two, paddingVertical: Spacing.half },
  chip: {
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
