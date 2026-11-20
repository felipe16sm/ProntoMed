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
  /** ISO 8601 (UTC) */
  createdAt: string;
  /** ISO 8601 (UTC) */
  updatedAt: string;
};

/** Resumo exibido na listagem — sem dados de contato, documentos ou clínicos. */
export type PatientListItem = Pick<Patient, 'id' | 'name' | 'createdAt'>;

/** Dados já validados e normalizados para gravação. */
export type PatientInput = Omit<Patient, 'id' | 'createdAt' | 'updatedAt'>;
