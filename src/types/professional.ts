export type Profession =
  | 'medicina'
  | 'enfermagem'
  | 'fisioterapia'
  | 'nutricao'
  | 'fonoaudiologia'
  | 'psicologia';

/** Áreas de atuação (nomes das áreas, neutros quanto a gênero). */
export const PROFESSIONS: { value: Profession; label: string }[] = [
  { value: 'medicina', label: 'Medicina' },
  { value: 'enfermagem', label: 'Enfermagem' },
  { value: 'fisioterapia', label: 'Fisioterapia' },
  { value: 'nutricao', label: 'Nutrição' },
  { value: 'fonoaudiologia', label: 'Fonoaudiologia' },
  { value: 'psicologia', label: 'Psicologia' },
];

export function professionLabel(value: Profession): string {
  return PROFESSIONS.find((p) => p.value === value)?.label ?? value;
}

/**
 * Id fixo do profissional criado ao migrar o cadastro de usuário único (versões anteriores).
 * Usado tanto pela migração do cofre quanto pela migração do banco (v4).
 */
export const LEGACY_PROFESSIONAL_ID = '00000000-0000-4000-8000-000000000001';

/** Profissional como gravado no banco criptografado. */
export type Professional = {
  id: string;
  name: string;
  profession: Profession;
  /** E-mail (opcional), usado para vincular a conta Google. */
  email: string | null;
  googleSub: string | null;
  googleEmail: string | null;
  googleLinkedAt: string | null;
  /** Quem cadastrou este profissional (null para o primeiro). */
  createdBy: string | null;
  /** Gerado pelos botões de teste (src/dev). */
  isTest: boolean;
  createdAt: string;
  updatedAt: string;
};

/**
 * Dados públicos de uma conta, disponíveis antes do login (para o autocompletar).
 * Ficam no cofre (SecureStore/Keystore), não no banco criptografado.
 */
export type AccountSummary = {
  id: string;
  username: string;
  name: string;
  profession: Profession;
  /** Conta de teste (criada pelos botões de desenvolvimento). */
  isTest?: boolean;
};

/** Autor exibido em consultas e cadastros. */
export type Author = { id: string; name: string; profession: Profession };
