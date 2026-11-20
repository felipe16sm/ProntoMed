import { normalizeEmail, validateEmail } from '@/security/validation';
import type { PatientInput, Sex } from '@/types/patient';
import { normalizeName, onlyDigits, parseBrDate, todayIso } from '@/utils/format';

/** Valores como digitados na tela (com máscaras). */
export type PatientFormValues = {
  name: string;
  birthDate: string; // DD/MM/AAAA
  sex: Sex | null;
  phone: string;
  email: string;
  cpf: string;
};

export type PatientFormErrors = Partial<Record<keyof PatientFormValues, string>>;

export const EMPTY_PATIENT_FORM: PatientFormValues = {
  name: '',
  birthDate: '',
  sex: null,
  phone: '',
  email: '',
  cpf: '',
};

const MIN_BIRTH_YEAR = 1900;

export function validateName(value: string): string | undefined {
  const name = normalizeName(value);
  if (!name) return 'Informe o nome completo do paciente.';
  if (name.length > 150) return 'O nome deve ter no máximo 150 caracteres.';
  if (/[0-9]/.test(name)) return 'O nome não deve conter números.';
  if (name.split(' ').length < 2) return 'Informe nome e sobrenome.';
  return undefined;
}

export function validateBirthDate(value: string): string | undefined {
  if (!value) return undefined;
  const iso = parseBrDate(value);
  if (!iso) return 'Data inválida. Use o formato DD/MM/AAAA.';
  if (iso > todayIso()) return 'A data de nascimento não pode estar no futuro.';
  if (Number(iso.slice(0, 4)) < MIN_BIRTH_YEAR) return `Informe uma data a partir de ${MIN_BIRTH_YEAR}.`;
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  const digits = onlyDigits(value);
  if (!digits) return undefined;
  if (digits.length < 10 || digits.length > 11 || digits.startsWith('0')) {
    return 'Telefone inválido. Informe DDD + número.';
  }
  return undefined;
}

export function validateOptionalEmail(value: string): string | undefined {
  if (!value.trim()) return undefined;
  return validateEmail(value) ?? undefined;
}

/** Verifica os dígitos verificadores do CPF. */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export function validateCpf(value: string): string | undefined {
  if (!onlyDigits(value)) return undefined;
  return isValidCpf(value) ? undefined : 'CPF inválido.';
}

/**
 * Valida o formulário completo. Se não houver erros, devolve os dados
 * normalizados prontos para gravação (datas ISO, somente dígitos, e-mail em minúsculas).
 */
export function validatePatientForm(
  values: PatientFormValues,
): { ok: true; data: PatientInput } | { ok: false; errors: PatientFormErrors } {
  const errors: PatientFormErrors = {
    name: validateName(values.name),
    birthDate: validateBirthDate(values.birthDate),
    phone: validatePhone(values.phone),
    email: validateOptionalEmail(values.email),
    cpf: validateCpf(values.cpf),
  };
  (Object.keys(errors) as (keyof PatientFormErrors)[]).forEach((key) => {
    if (!errors[key]) delete errors[key];
  });
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      name: normalizeName(values.name),
      birthDate: values.birthDate ? parseBrDate(values.birthDate) : null,
      sex: values.sex,
      phone: onlyDigits(values.phone) || null,
      email: values.email.trim() ? normalizeEmail(values.email) : null,
      cpf: onlyDigits(values.cpf) || null,
    },
  };
}
