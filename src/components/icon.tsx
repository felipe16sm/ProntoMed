import { SymbolView } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

/** Conjunto de ícones do app (Material Symbols no Android, SF Symbols no iOS). */
const ICONS = {
  search: { ios: 'magnifyingglass', android: 'search' },
  add: { ios: 'plus', android: 'add' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  account: { ios: 'person.crop.circle', android: 'account_circle' },
  clear: { ios: 'xmark.circle.fill', android: 'close' },
  group: { ios: 'person.2', android: 'group' },
  person: { ios: 'person', android: 'person' },
  history: { ios: 'clock.arrow.circlepath', android: 'history' },
  calendar: { ios: 'calendar', android: 'calendar_month' },
  notes: { ios: 'note.text', android: 'event_note' },
  expand: { ios: 'chevron.down', android: 'expand_more' },
  home: { ios: 'house', android: 'home' },
  community: { ios: 'map', android: 'location_on' },
  edit: { ios: 'pencil', android: 'edit' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
}) {
  const icon = ICONS[name];
  return (
    <SymbolView
      name={{ ios: icon.ios, android: icon.android, web: icon.android }}
      size={size}
      tintColor={color}
      style={[{ width: size, height: size }, style]}
      accessible={false}
    />
  );
}
