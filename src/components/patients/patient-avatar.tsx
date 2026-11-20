import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { initials } from '@/utils/format';

export function PatientAvatar({ name, size = 44 }: { name: string; size?: number }) {
  const theme = useTheme();
  return (
    <View
      accessible={false}
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.primarySoft },
      ]}>
      <ThemedText style={[styles.text, { color: theme.primary, fontSize: size * 0.36 }]}>
        {initials(name)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: 700, lineHeight: undefined },
});
