/** Mantém apenas os dígitos. */
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Minúsculas e sem acentos — usado na busca por nome. */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Remove espaços extras do nome mantendo a grafia digitada. */
export function normalizeName(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Iniciais do primeiro e do último nome (ex.: "Maria da Silva" → "MS"). */
export function initials(name: string): string {
  const parts = normalizeName(name).split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export function firstName(name: string): string {
  return normalizeName(name).split(' ')[0] ?? '';
}

// ───────── máscaras de digitação ─────────

/** 000.000.000-00 */
export function maskCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

/** (00) 0000-0000 ou (00) 00000-0000 */
export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const split = rest.length > 8 ? 5 : 4;
  return rest.length > split
    ? `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`
    : `(${ddd}) ${rest}`;
}

/** DD/MM/AAAA */
export function maskDate(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

// ───────── datas ─────────

/** "DD/MM/AAAA" → "AAAA-MM-DD", ou null se a data não existir no calendário. */
export function parseBrDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [, dd, mm, yyyy] = match;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${yyyy}-${mm}-${dd}`;
}

/** Data de hoje no fuso local, como AAAA-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** "AAAA-MM-DD" → "DD/MM/AAAA" */
export function formatIsoDate(value: string): string {
  const [yyyy, mm, dd] = value.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

/** Timestamp ISO → data local "DD/MM/AAAA". */
export function formatTimestampDate(value: string): string {
  return new Date(value).toLocaleDateString('pt-BR');
}

// ───────── números (padrão brasileiro: vírgula decimal) ─────────

/** Mantém dígitos e uma única vírgula (o ponto é convertido), com até `decimals` casas. */
export function maskDecimal(value: string, decimals = 1): string {
  const cleaned = value.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const [int, ...rest] = cleaned.split(',');
  if (rest.length === 0 || decimals === 0) return int.slice(0, 4);
  return `${int.slice(0, 4)},${rest.join('').slice(0, decimals)}`;
}

/** "72,5" → 72.5; vazio → null; inválido → NaN. */
export function parseDecimal(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+(,\d+)?$/.test(trimmed)) return Number.NaN;
  return Number(trimmed.replace(',', '.'));
}

/** 72.5 → "72,5" (sem zeros desnecessários). */
export function formatDecimal(value: number, decimals = 1): string {
  return String(Number(value.toFixed(decimals))).replace('.', ',');
}

/** Índice de massa corporal (kg/m²), ou null se faltar peso ou altura. */
export function bodyMassIndex(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const meters = heightCm / 100;
  return weightKg / (meters * meters);
}

/** CNS: 000 0000 0000 0000 */
export function maskCns(value: string): string {
  const d = onlyDigits(value).slice(0, 15);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7, 11), d.slice(11, 15)].filter(Boolean).join(' ');
}

/** Texto livre opcional: sem espaços nas pontas; vazio → null. */
export function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
