import { useState, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { PasswordStrengthMeter } from '@/components/password-strength-meter';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { passwordChecks } from '@/security/validation';

/** Espaço mínimo entre o campo em foco e o teclado. */
export const KEYBOARD_OFFSET = 96;
/** Para campos com sugestões logo abaixo (autocompletar), que também precisam ficar visíveis. */
export const KEYBOARD_OFFSET_WITH_SUGGESTIONS = 240;

/**
 * Tela de formulário rolável.
 * - `withHeader`: para telas abaixo do cabeçalho do Stack (conteúdo no topo, sem margem extra).
 * - Rola sozinha até o campo em foco quando o teclado abre. No Android (edge-to-edge) a janela
 *   não encolhe com o teclado, então o KeyboardAvoidingView não resolvia.
 * - `keyboardOffset`: quanto do conteúdo abaixo do campo em foco deve ficar visível.
 */
export function FormScreen({
  children,
  withHeader = false,
  keyboardOffset = KEYBOARD_OFFSET,
}: {
  children: ReactNode;
  withHeader?: boolean;
  keyboardOffset?: number;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView
      edges={withHeader ? ['bottom', 'left', 'right'] : undefined}
      style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAwareScrollView
        style={styles.flex}
        bottomOffset={keyboardOffset}
        contentContainerStyle={[styles.scroll, withHeader && styles.scrollTop]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

type TextFieldProps = Omit<TextInputProps, 'ref'> & {
  label: string;
  error?: string | null;
  ref?: Ref<TextInputInstance>;
  /** Estilo do contêiner (ex.: { flex: 1 } dentro de um FieldRow). */
  containerStyle?: StyleProp<ViewStyle>;
};

export function TextField({
  label,
  error,
  style,
  secureTextEntry,
  ref,
  containerStyle,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [hidden, setHidden] = useState(true);
  return (
    <View style={[styles.field, containerStyle]}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: error ? theme.danger : theme.border,
          },
        ]}>
        <TextInput
          ref={ref}
          placeholderTextColor={theme.textSecondary}
          style={[styles.input, { color: theme.text }, style]}
          secureTextEntry={secureTextEntry && hidden}
          autoCorrect={false}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}>
            <ThemedText type="small" themeColor="primary">
              {hidden ? 'Mostrar' : 'Ocultar'}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
      {children}
    </ThemedText>
  );
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = 'primary',
  icon,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
}) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const background =
    variant === 'primary' ? theme.primary : variant === 'danger' ? theme.danger : 'transparent';
  const color = variant === 'secondary' ? theme.primary : theme.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'secondary' ? theme.primary : background,
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}>
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? <Icon name={icon} size={22} color={color} /> : null}
          <ThemedText style={[styles.buttonText, { color }]}>{title}</ThemedText>
        </View>
      )}
    </Pressable>
  );
}

/** Indicador de força + requisitos mínimos da senha. */
export function PasswordRequirements({
  password,
  userInputs,
}: {
  password: string;
  userInputs?: string[];
}) {
  return (
    <View style={styles.requirements}>
      <PasswordStrengthMeter password={password} userInputs={userInputs} />
      {passwordChecks(password).map((check) => (
        <ThemedText
          key={check.label}
          type="small"
          themeColor={check.ok ? 'text' : 'textSecondary'}>
          {check.ok ? '✓' : '○'} {check.label}
        </ThemedText>
      ))}
    </View>
  );
}

/** Grupo de campos com título discreto (ex.: "IDENTIFICAÇÃO"). */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ThemedText>
      {children}
    </View>
  );
}

/** Campos lado a lado, com a mesma largura. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <View style={styles.fieldRow}>{children}</View>;
}

export function SwitchRow({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.switchRow}>
      <ThemedText style={styles.flex}>{label}</ThemedText>
      <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label} />
    </View>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.four },
  scrollTop: { justifyContent: 'flex-start', paddingTop: Spacing.three },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.three },
  field: { gap: Spacing.one },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: Spacing.three },
  button: {
    minHeight: 48,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  buttonText: { fontWeight: 600 },
  buttonContent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  requirements: { gap: Spacing.one },
  section: { gap: Spacing.three, marginBottom: Spacing.two },
  sectionTitle: { letterSpacing: 0.8 },
  fieldRow: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
});
