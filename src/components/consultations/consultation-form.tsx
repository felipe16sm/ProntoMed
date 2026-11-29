import { useState } from 'react';
import { StyleSheet } from 'react-native';

import {
  Button,
  ErrorText,
  FieldRow,
  FormScreen,
  FormSection,
  TextField,
} from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import type { ConsultationInput } from '@/types/consultation';
import { bodyMassIndex, formatDecimal, maskDate, maskDecimal, onlyDigits, parseDecimal } from '@/utils/format';
import { HEALTH_TEXT_MAX_LENGTH } from '@/validation/patient';
import {
  SOAP_MAX_LENGTH,
  validateConsultationForm,
  type ConsultationFormErrors,
  type ConsultationFormValues,
} from '@/validation/consultation';

// Dados clínicos não devem ir para o preenchimento automático do Android.
const NO_AUTOFILL = { autoComplete: 'off', importantForAutofill: 'no' } as const;
const half = { flex: 1 } as const;

type Props = {
  initialValues: ConsultationFormValues;
  patientName?: string;
  /** Data de nascimento do paciente (AAAA-MM-DD), para validar a data da consulta. */
  birthDate?: string | null;
  submitLabel: string;
  /** Texto sob Comorbidades/Medicações (o efeito difere entre cadastro e edição). */
  healthHint: string;
  /** Grava os dados validados. Deve lançar erro em caso de falha. */
  onSubmit: (data: ConsultationInput) => Promise<void>;
};

/**
 * Formulário de consulta (cadastro e edição), na ordem da ficha de atendimento da ONG:
 * sinais vitais e medidas, Subjetivo, Comorbidades, Medicações, Objetivo, Avaliação e Plano.
 */
export function ConsultationForm({
  initialValues,
  patientName,
  birthDate,
  submitLabel,
  healthHint,
  onSubmit,
}: Props) {
  const [values, setValues] = useState<ConsultationFormValues>(initialValues);
  const [errors, setErrors] = useState<ConsultationFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField(key: keyof ConsultationFormValues, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  /** Campo numérico inteiro (até 3 dígitos). */
  function intField(key: keyof ConsultationFormValues, label: string, placeholder: string) {
    return (
      <TextField
        containerStyle={half}
        label={label}
        placeholder={placeholder}
        value={values[key]}
        onChangeText={(v) => setField(key, onlyDigits(v).slice(0, 3))}
        error={errors[key]}
        keyboardType="number-pad"
        {...NO_AUTOFILL}
      />
    );
  }

  /** Campo de texto livre (SOAP, comorbidades, medicações). */
  function textField(
    key: keyof ConsultationFormValues,
    label: string,
    placeholder: string,
    maxLength = SOAP_MAX_LENGTH,
  ) {
    return (
      <TextField
        label={label}
        placeholder={placeholder}
        value={values[key]}
        onChangeText={(v) => setField(key, v)}
        error={errors[key]}
        multiline
        textAlignVertical="top"
        style={styles.text}
        maxLength={maxLength}
        autoCapitalize="sentences"
        autoCorrect
        {...NO_AUTOFILL}
      />
    );
  }

  const bmi = bodyMassIndex(parseDecimal(values.weight), parseDecimal(values.height));
  const showBmi = bmi !== null && Number.isFinite(bmi) && bmi > 5 && bmi < 150;

  async function handleSave() {
    if (saving) return;
    setFormError(null);
    const result = validateConsultationForm(values, birthDate);
    if (!result.ok) {
      setErrors(result.errors);
      setFormError('Revise os campos destacados.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.data);
    } catch {
      // Sem log: a mensagem do SQLite pode conter dados clínicos.
      setFormError('Não foi possível salvar a consulta. Tente novamente.');
      setSaving(false);
    }
  }

  return (
    <FormScreen withHeader>
      {patientName ? (
        <ThemedText type="small" themeColor="textSecondary">
          Paciente: <ThemedText type="smallBold">{patientName}</ThemedText>
        </ThemedText>
      ) : null}

      <TextField
        label="Data da consulta *"
        placeholder="DD/MM/AAAA"
        value={values.date}
        onChangeText={(v) => setField('date', maskDate(v))}
        error={errors.date}
        keyboardType="number-pad"
        maxLength={10}
        {...NO_AUTOFILL}
      />

      <FormSection title="Sinais vitais">
        <ThemedText type="smallBold">PA — Pressão arterial (mmHg)</ThemedText>
        <FieldRow>
          {intField('bpSystolic', 'Sistólica', '120')}
          <ThemedText style={styles.slash}>x</ThemedText>
          {intField('bpDiastolic', 'Diastólica', '80')}
        </FieldRow>
        <FieldRow>
          {intField('spo2', 'SatO2 (%)', '98')}
          {intField('heartRate', 'FC (bpm)', '72')}
        </FieldRow>
        <FieldRow>
          {intField('respiratoryRate', 'FR (irpm)', '16')}
          <TextField
            containerStyle={half}
            label="Temperatura (°C)"
            placeholder="36,5"
            value={values.temperature}
            onChangeText={(v) => setField('temperature', maskDecimal(v, 1))}
            error={errors.temperature}
            keyboardType="decimal-pad"
            {...NO_AUTOFILL}
          />
        </FieldRow>
      </FormSection>

      <FormSection title="Medidas">
        <FieldRow>
          <TextField
            containerStyle={half}
            label="Peso (kg)"
            placeholder="0,0"
            value={values.weight}
            onChangeText={(v) => setField('weight', maskDecimal(v, 2))}
            error={errors.weight}
            keyboardType="decimal-pad"
            {...NO_AUTOFILL}
          />
          <TextField
            containerStyle={half}
            label="Altura (cm)"
            placeholder="0"
            value={values.height}
            onChangeText={(v) => setField('height', maskDecimal(v, 1))}
            error={errors.height}
            keyboardType="decimal-pad"
            {...NO_AUTOFILL}
          />
        </FieldRow>
        {showBmi ? (
          <ThemedText type="small" themeColor="textSecondary">
            IMC calculado: <ThemedText type="smallBold">{formatDecimal(bmi)} kg/m²</ThemedText>
          </ThemedText>
        ) : null}
      </FormSection>

      <FormSection title="Subjetivo">
        {textField('subjective', 'Subjetivo', 'Queixas e relato do paciente…')}
      </FormSection>

      <FormSection title="Histórico de saúde">
        {textField('comorbidities', 'Comorbidades', 'Ex.: hipertensão, diabetes…', HEALTH_TEXT_MAX_LENGTH)}
        {textField(
          'chronicMedications',
          'Medicações de uso crônico',
          'Ex.: losartana 50 mg 1x/dia…',
          HEALTH_TEXT_MAX_LENGTH,
        )}
        <ThemedText type="small" themeColor="textSecondary">
          {healthHint}
        </ThemedText>
      </FormSection>

      <FormSection title="Objetivo">
        {textField('objective', 'Objetivo', 'Exame físico, achados…')}
      </FormSection>

      <FormSection title="Avaliação">
        {textField('assessment', 'Avaliação', 'Hipóteses, impressão clínica…')}
      </FormSection>

      <FormSection title="Plano">
        {textField('plan', 'Plano', 'Condutas, orientações, encaminhamentos, retorno…')}
      </FormSection>

      <ThemedText type="small" themeColor="textSecondary">
        Apenas a data é obrigatória. Preencha somente o que foi avaliado.
      </ThemedText>
      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title={submitLabel} onPress={handleSave} loading={saving} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  slash: { fontSize: 18, marginTop: 38 },
  text: { minHeight: 110 },
});
