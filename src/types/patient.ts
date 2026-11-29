import type { FamilyRef } from './family';
import type { Author } from './professional';

export type Sex = 'female' | 'male' | 'other';

export const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'female', label: 'Feminino' },
  { value: 'male', label: 'Masculino' },
  { value: 'other', label: 'Outro' },
];

export type Patient = {
  id: string;
  name: string;
  /** AAAA-MM-DD */
  birthDate: string | null;
  sex: Sex | null;
  /** Somente dígitos (DDD + número). */
  phone: string | null;
  email: string | null;
  /** Somente dígitos (11). */
  cpf: string | null;
  /** Cartão Nacional de Saúde: somente dígitos (15). */
  cns: string | null;
  familyId: string | null;
  /** Família (preenchida nas leituras de detalhe). */
  family: FamilyRef | null;
  /** Situação atual — atualizada a cada consulta. */
  comorbidities: string | null;
  chronicMedications: string | null;
  /** Profissional que cadastrou o paciente (preenchido nas leituras de detalhe). */
  createdBy: Author | null;
  /** Gerado pelos botões de teste (src/dev). */
  isTest: boolean;
  /** ISO 8601 (UTC) */
  createdAt: string;
  /** ISO 8601 (UTC) */
  updatedAt: string;
};

/** Resumo exibido na listagem — sem dados de contato, documentos ou clínicos. */
export type PatientListItem = Pick<Patient, 'id' | 'name' | 'createdAt' | 'isTest'>;

/** Dados já validados e normalizados para gravação. */
export type PatientInput = Omit<
  Patient,
  'id' | 'family' | 'createdBy' | 'isTest' | 'createdAt' | 'updatedAt'
>;
