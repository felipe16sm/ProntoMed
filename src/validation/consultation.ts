import type { Consultation, ConsultationInput } from '@/types/consultation';
import {
  formatDecimal,
  formatIsoDate,
  onlyDigits,
  optionalText,
  parseBrDate,
  parseDecimal,
  todayIso,
} from '@/utils/format';

import { HEALTH_TEXT_MAX_LENGTH } from './patient';

/** Valores como digitados na tela (na ordem da ficha de atendimento da ONG). */
export type ConsultationFormValues = {
  date: string; // DD/MM/AAAA
  bpSystolic: string;
  bpDiastolic: string;
  spo2: string;
  heartRate: string;
  respiratoryRate: string;
  temperature: string;
  weight: string;
  height: string;
  subjective: string;
  comorbidities: string;
  chronicMedications: string;
  objective: string;
  assessment: string;
  plan: string;
};

export type ConsultationFormErrors = Partial<Record<keyof ConsultationFormValues, string>>;

/** SOAP e textos livres. */
export const SOAP_MAX_LENGTH = 20_000;

/**
 * Nova consulta: data de hoje e comorbidades/medicações atuais do paciente,
 * para conferir e atualizar.
 */
export function emptyConsultationForm(
  patient?: { comorbidities: string | null; chronicMedications: string | null } | null,
): ConsultationFormValues {
  return {
    date: formatIsoDate(todayIso()),
    bpSystolic: '',
    bpDiastolic: '',
    spo2: '',
    heartRate: '',
    respiratoryRate: '',
    temperature: '',
    weight: '',
    height: '',
    subjective: '',
    comorbidities: patient?.comorbidities ?? '',
    chronicMedications: patient?.chronicMedications ?? '',
    objective: '',
    assessment: '',
    plan: '',
  };
}

/** Preenche o formulário com uma consulta existente (edição). */
export function consultationToFormValues(c: Consultation): ConsultationFormValues {
  const decimal = (value: number | null, decimals: number) =>
    value === null ? '' : formatDecimal(value, decimals);
  const integer = (value: number | null) => (value === null ? '' : String(value));
  return {
    date: formatIsoDate(c.date),
    bpSystolic: integer(c.bpSystolic),
    bpDiastolic: integer(c.bpDiastolic),
    spo2: integer(c.spo2),
    heartRate: integer(c.heartRate),
    respiratoryRate: integer(c.respiratoryRate),
    temperature: decimal(c.temperatureC, 1),
    weight: decimal(c.weightKg, 2),
    height: decimal(c.heightCm, 1),
    subjective: c.subjective ?? '',
    comorbidities: c.comorbidities ?? '',
    chronicMedications: c.chronicMedications ?? '',
    objective: c.objective ?? '',
    assessment: c.assessment ?? '',
    plan: c.plan ?? '',
  };
}

/**
 * Faixas aceitas: amplas o bastante para cobrir casos extremos reais (neonatos, obesidade
 * mórbida, hipotermia), servindo só para barrar erros de digitação evidentes.
 */
const RANGES = {
  weight: { min: 0.3, max: 400, unit: 'kg' },
  height: { min: 20, max: 250, unit: 'cm' },
  bpSystolic: { min: 40, max: 300, unit: 'mmHg' },
  bpDiastolic: { min: 20, max: 200, unit: 'mmHg' },
  spo2: { min: 50, max: 100, unit: '%' },
  heartRate: { min: 20, max: 300, unit: 'bpm' },
  respiratoryRate: { min: 4, max: 100, unit: 'irpm' },
  temperature: { min: 25, max: 45, unit: '°C' },
} as const;

type NumericField = keyof typeof RANGES;

function checkRange(field: NumericField, value: number | null): string | undefined {
  if (value === null) return undefined;
  const { min, max, unit } = RANGES[field];
  if (Number.isNaN(value)) return 'Valor inválido.';
  if (value < min || value > max) {
    return `Informe um valor entre ${String(min).replace('.', ',')} e ${max} ${unit}.`;
  }
  return undefined;
}

function checkLength(value: string, max: number): string | undefined {
  return value.trim().length > max ? `Use no máximo ${max} caracteres.` : undefined;
}

function parseInteger(value: string): number | null {
  const digits = onlyDigits(value);
  return digits ? Number(digits) : null;
}

export function validateConsultationDate(value: string, birthDateIso?: string | null): string | undefined {
  if (!value) return 'Informe a data da consulta.';
  const iso = parseBrDate(value);
  if (!iso) return 'Data inválida. Use o formato DD/MM/AAAA.';
  if (iso > todayIso()) return 'A data da consulta não pode estar no futuro.';
  if (birthDateIso && iso < birthDateIso) {
    return 'A data da consulta é anterior ao nascimento do paciente.';
  }
  return undefined;
}

/**
 * Valida o formulário. Se não houver erros, devolve os dados normalizados para gravação.
 * Apenas a data é obrigatória (já vem preenchida com hoje).
 */
export function validateConsultationForm(
  values: ConsultationFormValues,
  birthDateIso?: string | null,
): { ok: true; data: ConsultationInput } | { ok: false; errors: ConsultationFormErrors } {
  const weight = parseDecimal(values.weight);
  const height = parseDecimal(values.height);
  const temperature = parseDecimal(values.temperature);
  const bpSystolic = parseInteger(values.bpSystolic);
  const bpDiastolic = parseInteger(values.bpDiastolic);
  const spo2 = parseInteger(values.spo2);
  const heartRate = parseInteger(values.heartRate);
  const respiratoryRate = parseInteger(values.respiratoryRate);

  const errors: ConsultationFormErrors = {
    date: validateConsultationDate(values.date, birthDateIso),
    bpSystolic: checkRange('bpSystolic', bpSystolic),
    bpDiastolic: checkRange('bpDiastolic', bpDiastolic),
    spo2: checkRange('spo2', spo2),
    heartRate: checkRange('heartRate', heartRate),
    respiratoryRate: checkRange('respiratoryRate', respiratoryRate),
    temperature: checkRange('temperature', temperature),
    weight: checkRange('weight', weight),
    height: checkRange('height', height),
    subjective: checkLength(values.subjective, SOAP_MAX_LENGTH),
    comorbidities: checkLength(values.comorbidities, HEALTH_TEXT_MAX_LENGTH),
    chronicMedications: checkLength(values.chronicMedications, HEALTH_TEXT_MAX_LENGTH),
    objective: checkLength(values.objective, SOAP_MAX_LENGTH),
    assessment: checkLength(values.assessment, SOAP_MAX_LENGTH),
    plan: checkLength(values.plan, SOAP_MAX_LENGTH),
  };

  if (!errors.bpSystolic && !errors.bpDiastolic) {
    if ((bpSystolic === null) !== (bpDiastolic === null)) {
      errors[bpSystolic === null ? 'bpSystolic' : 'bpDiastolic'] =
        'Informe a pressão sistólica e a diastólica.';
    } else if (bpSystolic !== null && bpDiastolic !== null && bpSystolic <= bpDiastolic) {
      errors.bpDiastolic = 'A diastólica deve ser menor que a sistólica.';
    }
  }

  (Object.keys(errors) as (keyof ConsultationFormErrors)[]).forEach((key) => {
    if (!errors[key]) delete errors[key];
  });
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      date: parseBrDate(values.date)!,
      bpSystolic,
      bpDiastolic,
      spo2,
      heartRate,
      respiratoryRate,
      temperatureC: temperature,
      weightKg: weight,
      heightCm: height,
      subjective: optionalText(values.subjective),
      comorbidities: optionalText(values.comorbidities),
      chronicMedications: optionalText(values.chronicMedications),
      objective: optionalText(values.objective),
      assessment: optionalText(values.assessment),
      plan: optionalText(values.plan),
    },
  };
}
