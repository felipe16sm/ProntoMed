import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { Button, ErrorText, FormScreen, TextField } from '@/components/form';
import { SexSelector } from '@/components/patients/sex-selector';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { PatientRepositoryError, createPatient } from '@/db/patient-repository';
import { useDatabase } from '@/security/vault-context';
import { maskCpf, maskDate, maskPhone } from '@/utils/format';
import {
  EMPTY_PATIENT_FORM,
  validateBirthDate,
  validateCpf,
  validateName,
  validateOptionalEmail,
  validatePatientForm,
  validatePhone,
  type PatientFormErrors,
  type PatientFormValues,
} from '@/validation/patient';

/** Validação por campo ao sair dele (o envio valida tudo de novo). */
const FIELD_VALIDATORS: Partial<Record<keyof PatientFormValues, (v: string) => string | undefined>> = {
  name: validateName,
  birthDate: validateBirthDate,
  phone: validatePhone,
  email: validateOptionalEmail,
  cpf: validateCpf,
};

// Campos de pacientes não devem receber sugestões do preenchimento automático do Android
// (que poderia sugerir os dados do próprio médico).
const NO_AUTOFILL = { autoComplete: 'off', importantForAutofill: 'no', autoCorrect: false } as const;

export default function NovoPacienteScreen() {
  const db = useDatabase();
  const [values, setValues] = useState<PatientFormValues>(EMPTY_PATIENT_FORM);
  const [errors, setErrors] = useState<PatientFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const birthRef = useRef<TextInputInstance>(null);
  const phoneRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const cpfRef = useRef<TextInputInstance>(null);

  function setField<K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    // Remove o erro do campo assim que o usuário volta a editá-lo.
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validateField(key: keyof PatientFormValues) {
    const validator = FIELD_VALIDATORS[key];
    const value = values[key];
    if (validator && typeof value === 'string') {
      setErrors((e) => ({ ...e, [key]: validator(value) }));
    }
  }

  async function handleSave() {
    if (saving) return;
    setFormError(null);
    const result = validatePatientForm(values);
    if (!result.ok) {
      setErrors(result.errors);
      setFormError('Revise os campos destacados.');
      return;
    }
    setSaving(true);
    try {
      await createPatient(db, result.data);
      router.back(); // a lista recarrega ao voltar ao foco
    } catch (e) {
      if (e instanceof PatientRepositoryError && e.code === 'DUPLICATE_CPF') {
        setErrors((prev) => ({ ...prev, cpf: e.message }));
      } else {
        // Sem log do erro: a mensagem do SQLite pode conter dados do paciente.
        setFormError('Não foi possível salvar o paciente. Tente novamente.');
      }
      setSaving(false);
    }
  }

  return (
    <FormScreen withHeader>
      <Section title="Identificação">
        <TextField
          label="Nome completo *"
          value={values.name}
          onChangeText={(v) => setField('name', v)}
          onBlur={() => validateField('name')}
          error={errors.name}
          autoCapitalize="words"
          textContentType="none"
          returnKeyType="next"
          onSubmitEditing={() => birthRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
        <TextField
          ref={birthRef}
          label="Data de nascimento"
          placeholder="DD/MM/AAAA"
          value={values.birthDate}
          onChangeText={(v) => setField('birthDate', maskDate(v))}
          onBlur={() => validateField('birthDate')}
          error={errors.birthDate}
          keyboardType="number-pad"
          maxLength={10}
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
        <SexSelector value={values.sex} onChange={(v) => setField('sex', v)} />
      </Section>

      <Section title="Contato">
        <TextField
          ref={phoneRef}
          label="Telefone"
          placeholder="(00) 00000-0000"
          value={values.phone}
          onChangeText={(v) => setField('phone', maskPhone(v))}
          onBlur={() => validateField('phone')}
          error={errors.phone}
          keyboardType="phone-pad"
          maxLength={15}
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
        <TextField
          ref={emailRef}
          label="E-mail"
          placeholder="nome@exemplo.com"
          value={values.email}
          onChangeText={(v) => setField('email', v)}
          onBlur={() => validateField('email')}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          returnKeyType="next"
          onSubmitEditing={() => cpfRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
      </Section>

      <Section title="Documento">
        <TextField
          ref={cpfRef}
          label="CPF"
          placeholder="000.000.000-00"
          value={values.cpf}
          onChangeText={(v) => setField('cpf', maskCpf(v))}
          onBlur={() => validateField('cpf')}
          error={errors.cpf}
          keyboardType="number-pad"
          maxLength={14}
          returnKeyType="done"
          onSubmitEditing={handleSave}
          {...NO_AUTOFILL}
        />
      </Section>

      <ThemedText type="small" themeColor="textSecondary">
        * Campo obrigatório. Os demais podem ser preenchidos depois.
      </ThemedText>
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Salvar paciente" onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three, marginBottom: Spacing.two },
  sectionTitle: { letterSpacing: 0.8 },
});
