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
import {
  ASSESSMENT_MAX_LENGTH,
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
  /** Grava os dados validados. Deve lançar erro em caso de falha. */
  onSubmit: (data: ConsultationInput) => Promise<void>;
};

/** Formulário de consulta, usado no cadastro e na edição. */
export function ConsultationForm({ initialValues, patientName, birthDate, submitLabel, onSubmit }: Props) {
  const [values, setValues] = useState<ConsultationFormValues>(initialValues);
  const [errors, setErrors] = useState<ConsultationFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField(key: keyof ConsultationFormValues, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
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

      <FormSection title="Medidas antropométricas">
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

      <FormSection title="Sinais vitais">
        <ThemedText type="smallBold">Pressão arterial (mmHg)</ThemedText>
        <FieldRow>
          <TextField
            containerStyle={half}
            label="Sistólica"
            placeholder="120"
            value={values.bpSystolic}
            onChangeText={(v) => setField('bpSystolic', onlyDigits(v).slice(0, 3))}
            error={errors.bpSystolic}
            keyboardType="number-pad"
            {...NO_AUTOFILL}
          />
          <ThemedText style={styles.slash}>/</ThemedText>
          <TextField
            containerStyle={half}
            label="Diastólica"
            placeholder="80"
            value={values.bpDiastolic}
            onChangeText={(v) => setField('bpDiastolic', onlyDigits(v).slice(0, 3))}
            error={errors.bpDiastolic}
            keyboardType="number-pad"
            {...NO_AUTOFILL}
          />
        </FieldRow>
        <FieldRow>
          <TextField
            containerStyle={half}
            label="Freq. cardíaca (bpm)"
            placeholder="0"
            value={values.heartRate}
            onChangeText={(v) => setField('heartRate', onlyDigits(v).slice(0, 3))}
            error={errors.heartRate}
            keyboardType="number-pad"
            {...NO_AUTOFILL}
          />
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

      <FormSection title="Avaliação">
        <TextField
          label="Avaliação"
          placeholder="Queixas, exame físico, hipóteses, condutas…"
          value={values.assessment}
          onChangeText={(v) => setField('assessment', v)}
          error={errors.assessment}
          multiline
          textAlignVertical="top"
          style={styles.assessment}
          maxLength={ASSESSMENT_MAX_LENGTH}
          autoCapitalize="sentences"
          autoCorrect
          {...NO_AUTOFILL}
        />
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
  slash: { fontSize: 22, marginTop: 34 },
  assessment: { minHeight: 180 },
});
