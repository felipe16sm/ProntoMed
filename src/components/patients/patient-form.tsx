import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { ChipGroup } from '@/components/chip-group';
import { FamilyPicker } from '@/components/families/family-picker';
import {
  Button,
  ErrorText,
  FormScreen,
  FormSection,
  KEYBOARD_OFFSET_WITH_SUGGESTIONS,
  TextField,
} from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { PatientRepositoryError } from '@/db/patient-repository';
import type { FamilyRef } from '@/types/family';
import { SEX_OPTIONS, type PatientInput } from '@/types/patient';
import { maskCns, maskCpf, maskDate, maskPhone } from '@/utils/format';
import {
  HEALTH_TEXT_MAX_LENGTH,
  validateBirthDate,
  validateCns,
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
  cns: validateCns,
};

// Campos de pacientes não devem receber sugestões do preenchimento automático do Android
// (que poderia sugerir os dados do próprio profissional).
const NO_AUTOFILL = { autoComplete: 'off', importantForAutofill: 'no', autoCorrect: false } as const;

type Props = {
  initialValues: PatientFormValues;
  initialFamily: FamilyRef | null;
  submitLabel: string;
  /** Grava os dados validados. Deve lançar erro em caso de falha. */
  onSubmit: (data: PatientInput) => Promise<void>;
};

/** Formulário de paciente (cadastro e edição), na ordem da ficha de atendimento da ONG. */
export function PatientForm({ initialValues, initialFamily, submitLabel, onSubmit }: Props) {
  const [values, setValues] = useState<PatientFormValues>(initialValues);
  const [family, setFamily] = useState<FamilyRef | null>(initialFamily);
  const [errors, setErrors] = useState<PatientFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const birthRef = useRef<TextInputInstance>(null);
  const phoneRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const cpfRef = useRef<TextInputInstance>(null);
  const cnsRef = useRef<TextInputInstance>(null);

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
    const result = validatePatientForm({ ...values, familyId: family?.id ?? null });
    if (!result.ok) {
      setErrors(result.errors);
      setFormError('Revise os campos destacados.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.data);
    } catch (e) {
      if (e instanceof PatientRepositoryError && e.code === 'DUPLICATE_CPF') {
        setErrors((prev) => ({ ...prev, cpf: e.message }));
      } else if (e instanceof PatientRepositoryError && e.code === 'DUPLICATE_CNS') {
        setErrors((prev) => ({ ...prev, cns: e.message }));
      } else {
        // Sem log do erro: a mensagem do SQLite pode conter dados do paciente.
        setFormError('Não foi possível salvar o paciente. Tente novamente.');
      }
      setSaving(false);
    }
  }

  return (
    <FormScreen withHeader keyboardOffset={KEYBOARD_OFFSET_WITH_SUGGESTIONS}>
      <FormSection title="Identificação">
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
          {...NO_AUTOFILL}
        />
        <ChipGroup
          label="Sexo"
          options={SEX_OPTIONS}
          value={values.sex}
          onChange={(v) => setField('sex', v)}
          allowDeselect
        />
      </FormSection>

      <FormSection title="Família e comunidade">
        <FamilyPicker value={family} onChange={setFamily} />
      </FormSection>

      <FormSection title="Documentos">
        <TextField
          ref={cnsRef}
          label="CNS (Cartão Nacional de Saúde)"
          placeholder="000 0000 0000 0000"
          value={values.cns}
          onChangeText={(v) => setField('cns', maskCns(v))}
          onBlur={() => validateField('cns')}
          error={errors.cns}
          keyboardType="number-pad"
          maxLength={18}
          returnKeyType="next"
          onSubmitEditing={() => cpfRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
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
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          submitBehavior="submit"
          {...NO_AUTOFILL}
        />
      </FormSection>

      <FormSection title="Contato">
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
          {...NO_AUTOFILL}
        />
      </FormSection>

      <FormSection title="Saúde">
        <TextField
          label="Comorbidades"
          placeholder="Ex.: hipertensão, diabetes…"
          value={values.comorbidities}
          onChangeText={(v) => setField('comorbidities', v)}
          error={errors.comorbidities}
          multiline
          textAlignVertical="top"
          maxLength={HEALTH_TEXT_MAX_LENGTH}
          autoCapitalize="sentences"
          autoComplete="off"
          importantForAutofill="no"
        />
        <TextField
          label="Medicações de uso crônico"
          placeholder="Ex.: losartana 50 mg 1x/dia…"
          value={values.chronicMedications}
          onChangeText={(v) => setField('chronicMedications', v)}
          error={errors.chronicMedications}
          multiline
          textAlignVertical="top"
          maxLength={HEALTH_TEXT_MAX_LENGTH}
          autoCapitalize="sentences"
          autoComplete="off"
          importantForAutofill="no"
        />
        <ThemedText type="small" themeColor="textSecondary">
          Também podem ser atualizadas a cada consulta.
        </ThemedText>
      </FormSection>

      <ThemedText type="small" themeColor="textSecondary">
        * Campo obrigatório. Os demais podem ser preenchidos depois.
      </ThemedText>
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title={submitLabel} onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}
