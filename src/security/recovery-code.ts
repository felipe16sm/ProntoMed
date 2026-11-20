import { randomBytes } from './crypto';

// Base32 de Crockford: sem I, L, O e U, para evitar confusão ao copiar à mão.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_CHARS = 24; // 24 × 5 bits = 120 bits de entropia
const GROUP = 4;

export function generateRecoveryCode(): string {
  const bytes = randomBytes(15); // 120 bits
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return formatRecoveryCode(out.slice(0, CODE_CHARS));
}

/** Remove separadores, coloca em maiúsculas e corrige caracteres ambíguos. */
export function normalizeRecoveryCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function isRecoveryCodeWellFormed(input: string): boolean {
  const code = normalizeRecoveryCode(input);
  return code.length === CODE_CHARS && [...code].every((c) => ALPHABET.includes(c));
}

export function formatRecoveryCode(input: string): string {
  const code = normalizeRecoveryCode(input);
  return code.match(new RegExp(`.{1,${GROUP}}`, 'g'))?.join('-') ?? code;
}
