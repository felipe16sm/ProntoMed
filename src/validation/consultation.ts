import type { Consultation, ConsultationInput } from '@/types/consultation';
import {
  formatDecimal,
  formatIsoDate,
  onlyDigits,
  parseBrDate,
  parseDecimal,
  todayIso,
} from '@/utils/format';

/** Valores como digitados na tela. */
export type ConsultationFormValues = {
  date: string; // DD/MM/AAAA
  weight: string;
  height: string;
  bpSystolic: string;
  bpDiastolic: string;
  heartRate: string;
  temperature: string;
  assessment: string;
};

export type ConsultationFormErrors = Partial<Record<keyof ConsultationFormValues, string>>;

export function emptyConsultationForm(): ConsultationFormValues {
  return {
    date: formatIsoDate(todayIso()),
    weight: '',
    height: '',
    bpSystolic: '',
    bpDiastolic: '',
    heartRate: '',
    temperature: '',
    assessment: '',
  };
}

/** Preenche o formulário com uma consulta existente (edição). */
export function consultationToFormValues(c: Consultation): ConsultationFormValues {
  const decimal = (value: number | null, decimals: number) =>
    value === null ? '' : formatDecimal(value, decimals);
  const integer = (value: number | null) => (value === null ? '' : String(value));
  return {
    date: formatIsoDate(c.date),
    weight: decimal(c.weightKg, 2),
    height: decimal(c.heightCm, 1),
    bpSystolic: integer(c.bpSystolic),
    bpDiastolic: integer(c.bpDiastolic),
    heartRate: integer(c.heartRate),
    temperature: decimal(c.temperatureC, 1),
    assessment: c.assessment ?? '',
  };
}

export const ASSESSMENT_MAX_LENGTH = 20_000;

/**
 * Faixas aceitas: amplas o bastante para cobrir casos extremos reais (neonatos, obesidade
 * mórbida, hipotermia), servindo só para barrar erros de digitação evidentes.
 */
const RANGES = {
  weight: { min: 0.3, max: 400, unit: 'kg' },
  height: { min: 20, max: 250, unit: 'cm' },
  bpSystolic: { min: 40, max: 300, unit: 'mmHg' },
  bpDiastolic: { min: 20, max: 200, unit: 'mmHg' },
  heartRate: { min: 20, max: 300, unit: 'bpm' },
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
  const heartRate = parseInteger(values.heartRate);
  const assessment = values.assessment.trim();

  const errors: ConsultationFormErrors = {
    date: validateConsultationDate(values.date, birthDateIso),
    weight: checkRange('weight', weight),
    height: checkRange('height', height),
    bpSystolic: checkRange('bpSystolic', bpSystolic),
    bpDiastolic: checkRange('bpDiastolic', bpDiastolic),
    heartRate: checkRange('heartRate', heartRate),
    temperature: checkRange('temperature', temperature),
    assessment:
      assessment.length > ASSESSMENT_MAX_LENGTH
        ? `A avaliação deve ter no máximo ${ASSESSMENT_MAX_LENGTH} caracteres.`
        : undefined,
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
      weightKg: weight,
      heightCm: height,
      bpSystolic,
      bpDiastolic,
      heartRate,
      temperatureC: temperature,
      assessment: assessment || null,
    },
  };
}
