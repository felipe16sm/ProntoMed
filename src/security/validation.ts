export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordCheck = { label: string; ok: boolean };

export function normalizeSecret(value: string): string {
  return value.normalize('NFC');
}

export function passwordChecks(password: string): PasswordCheck[] {
  return [
    { label: `Pelo menos ${PASSWORD_MIN_LENGTH} caracteres`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { label: 'Uma letra', ok: /\p{L}/u.test(password) },
    { label: 'Um número', ok: /\p{N}/u.test(password) },
    { label: 'Um caractere especial (ex.: ! @ # $ %)', ok: /[^\p{L}\p{N}\s]/u.test(password) },
  ];
}

export function validatePassword(password: string): string | null {
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;
  }
  if (/^\s|\s$/.test(password)) {
    return 'A senha não pode começar nem terminar com espaço.';
  }
  return passwordChecks(password).every((c) => c.ok)
    ? null
    : 'A senha deve ter no mínimo 8 caracteres, com letras, números e caracteres especiais.';
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const value = normalizeEmail(email);
  if (!value) return 'Informe o e-mail.';
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return 'Informe um e-mail válido.';
  }
  return null;
}

export function validateName(name: string): string | null {
  const value = name.trim();
  if (!value) return 'Informe o nome do médico.';
  if (value.length < 3) return 'O nome deve ter pelo menos 3 caracteres.';
  if (value.length > 120) return 'O nome deve ter no máximo 120 caracteres.';
  return null;
}
