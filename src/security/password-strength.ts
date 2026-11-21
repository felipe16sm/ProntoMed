/**
 * Estimativa local da força da senha (nada é enviado para fora do aparelho).
 *
 * Calcula uma entropia aproximada e desconta padrões que atacantes testam primeiro:
 * palavras e senhas comuns, dados pessoais (nome/e-mail), sequências (abcd, 1234),
 * repetições (aaaa), anos e trechos de teclado (qwerty). É uma heurística: serve para
 * orientar o usuário, não como garantia.
 */

export type StrengthLevel = 0 | 1 | 2 | 3;

export type PasswordStrength = {
  level: StrengthLevel;
  label: 'Fraca' | 'Razoável' | 'Boa' | 'Forte';
  /** Entropia estimada, em bits. */
  bits: number;
  /** Dica principal para melhorar (ausente quando a senha já é forte). */
  suggestion?: string;
};

const LABELS = ['Fraca', 'Razoável', 'Boa', 'Forte'] as const;

/** Limites em bits para Razoável, Boa e Forte. */
const THRESHOLDS = [40, 60, 75];

// Trechos que aparecem com frequência em senhas (em minúsculas, sem acentos).
const COMMON_FRAGMENTS = [
  'senha', 'password', 'passw', 'prontomed', 'pronto', 'medico', 'medica', 'doutor', 'doutora',
  'clinica', 'saude', 'hospital', 'admin', 'usuario', 'teste', 'brasil', 'amor', 'deus', 'jesus',
  'familia', 'futebol', 'flamengo', 'corinthians', 'palmeiras', 'gremio', 'santos', 'vasco',
  'iloveyou', 'letmein', 'welcome', 'mudar', 'trocar',
  'acesso', 'segredo', 'master', 'root', 'login',
];

// Linhas do teclado para detectar "qwertyu", "asdfgh"…
const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];

/** Custo, em bits, de um trecho que um atacante adivinharia cedo. */
const GUESSABLE_BITS = 6;

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function charsetSize(password: string): number {
  let size = 0;
  if (/[a-z]/.test(password)) size += 26;
  if (/[A-Z]/.test(password)) size += 26;
  if (/[0-9]/.test(password)) size += 10;
  if (/[^A-Za-z0-9\s]/.test(password)) size += 33;
  if (/\s/.test(password)) size += 1;
  if (/[^\x00-\x7F]/.test(password)) size += 40; // letras acentuadas etc.
  return Math.max(size, 10);
}

/** Marca sequências (abc, 321) e repetições (aaa) com 3+ caracteres, mantendo o 1º como "livre". */
function markRunsAndRepeats(lower: string, covered: boolean[]) {
  const found = { sequence: false, repeat: false };
  let i = 0;
  while (i < lower.length - 2) {
    const step = lower.charCodeAt(i + 1) - lower.charCodeAt(i);
    if (Math.abs(step) > 1) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j + 1 < lower.length && lower.charCodeAt(j + 1) - lower.charCodeAt(j) === step) j++;
    if (j - i + 1 >= 3) {
      if (step === 0) found.repeat = true;
      else found.sequence = true;
      for (let k = i + 1; k <= j; k++) covered[k] = true;
      i = j + 1;
    } else {
      i++;
    }
  }
  return found;
}

function markFragments(lower: string, fragments: string[], covered: boolean[]): boolean {
  let found = false;
  for (const fragment of fragments) {
    if (fragment.length < 3) continue;
    let index = lower.indexOf(fragment);
    while (index !== -1) {
      found = true;
      for (let j = index; j < index + fragment.length; j++) covered[j] = true;
      index = lower.indexOf(fragment, index + 1);
    }
  }
  return found;
}

function keyboardFragments(lower: string): string[] {
  const out: string[] = [];
  for (const row of KEYBOARD_ROWS) {
    for (let len = 4; len <= row.length; len++) {
      for (let i = 0; i + len <= row.length; i++) {
        const piece = row.slice(i, i + len);
        if (lower.includes(piece)) out.push(piece);
      }
    }
  }
  return out;
}

/** Trechos pessoais que não devem compor a senha (nome, partes do e-mail). */
function personalFragments(userInputs: string[]): string[] {
  return userInputs
    .flatMap((input) => normalize(input).split(/[^a-z0-9]+/))
    .filter((part) => part.length >= 3);
}

export function estimatePasswordStrength(password: string, userInputs: string[] = []): PasswordStrength {
  if (!password) return { level: 0, label: LABELS[0], bits: 0 };

  const lower = normalize(password);
  const pool = charsetSize(password);
  const bitsPerChar = Math.log2(pool);
  const covered = new Array<boolean>(lower.length).fill(false);

  const personal = markFragments(lower, personalFragments(userInputs), covered);
  const common = markFragments(lower, COMMON_FRAGMENTS, covered);
  const keyboard = markFragments(lower, keyboardFragments(lower), covered);
  const years = /(19|20)\d{2}/.test(lower);
  if (years) markFragments(lower, lower.match(/(19|20)\d{2}/g) ?? [], covered);
  const runs = markRunsAndRepeats(lower, covered);

  // Cada trecho coberto por um padrão vale poucos bits; o restante vale o alfabeto inteiro.
  const free = covered.filter((c) => !c).length;
  const patternGroups = [personal, common, keyboard, years, runs.sequence, runs.repeat].filter(Boolean).length;
  const bits = Math.round(free * bitsPerChar + patternGroups * GUESSABLE_BITS);

  const level = THRESHOLDS.filter((t) => bits >= t).length as StrengthLevel;

  let suggestion: string | undefined;
  if (level < 3) {
    if (personal) suggestion = 'Evite usar seu nome ou e-mail na senha.';
    else if (common) suggestion = 'Evite palavras óbvias como "senha", "medico" ou o nome do app.';
    else if (keyboard || runs.sequence) suggestion = 'Evite sequências como "1234", "abcd" ou "qwerty".';
    else if (runs.repeat) suggestion = 'Evite caracteres repetidos em sequência.';
    else if (years) suggestion = 'Evite anos e datas, que são fáceis de adivinhar.';
    else if (password.length < 12) suggestion = 'Use 12 caracteres ou mais — uma frase com várias palavras é fácil de lembrar.';
    else suggestion = 'Misture mais tipos de caracteres ou aumente o tamanho.';
  }

  return { level, label: LABELS[level], bits, suggestion };
}
