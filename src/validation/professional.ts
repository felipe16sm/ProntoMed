import { validatePassword } from '@/security/validation';
import type { Profession } from '@/types/professional';
import { normalizeForSearch, normalizeName } from '@/utils/format';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

/** Usuário de login: minúsculas, sem acentos e sem espaços. */
export function normalizeUsername(value: string): string {
  return normalizeForSearch(value).replace(/\s+/g, '');
}

export function validateUsername(value: string, taken: string[] = []): string | undefined {
  const username = normalizeUsername(value);
  if (!username) return 'Informe o usuário.';
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) {
    return `O usuário deve ter entre ${USERNAME_MIN} e ${USERNAME_MAX} caracteres.`;
  }
  if (!/^[a-z][a-z0-9._-]*$/.test(username)) {
    return 'Use letras, números, ponto, hífen ou sublinhado, começando por uma letra.';
  }
  if (taken.includes(username)) return 'Este usuário já está em uso.';
  return undefined;
}

/** Sugere um usuário a partir do nome: "Ana Paula Souza" → "ana.souza". */
export function suggestUsername(name: string): string {
  const parts = normalizeForSearch(name)
    .replace(/[^a-z\s]/g, '')
    .split(' ')
    .filter(Boolean);
  if (parts.length === 0) return '';
  const base = parts.length > 1 ? `${parts[0]}.${parts[parts.length - 1]}` : parts[0];
  return base.slice(0, USERNAME_MAX);
}

export function validateProfessionalName(value: string): string | undefined {
  const name = normalizeName(value);
  if (!name) return 'Informe o nome completo.';
  if (name.length > 120) return 'O nome deve ter no máximo 120 caracteres.';
  if (/[0-9]/.test(name)) return 'O nome não deve conter números.';
  if (name.split(' ').length < 2) return 'Informe nome e sobrenome.';
  return undefined;
}

export type ProfessionalFormValues = {
  name: string;
  profession: Profession | null;
  username: string;
  password: string;
  confirm: string;
};

export type ProfessionalFormErrors = Partial<Record<keyof ProfessionalFormValues, string>>;

export const EMPTY_PROFESSIONAL_FORM: ProfessionalFormValues = {
  name: '',
  profession: null,
  username: '',
  password: '',
  confirm: '',
};

export function validateProfessionalForm(
  values: ProfessionalFormValues,
  takenUsernames: string[],
):
  | { ok: true; data: { name: string; profession: Profession; username: string; password: string } }
  | { ok: false; errors: ProfessionalFormErrors } {
  const errors: ProfessionalFormErrors = {
    name: validateProfessionalName(values.name),
    profession: values.profession ? undefined : 'Selecione a área de atuação.',
    username: validateUsername(values.username, takenUsernames),
    password: validatePassword(values.password) ?? undefined,
    confirm: values.password === values.confirm ? undefined : 'As senhas não conferem.',
  };
  (Object.keys(errors) as (keyof ProfessionalFormErrors)[]).forEach((k) => {
    if (!errors[k]) delete errors[k];
  });
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      name: normalizeName(values.name),
      profession: values.profession!,
      username: normalizeUsername(values.username),
      password: values.password,
    },
  };
}
