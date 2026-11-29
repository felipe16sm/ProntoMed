/**
 * Família atendida pela ONG. O atendimento é organizado por família (visitas às residências);
 * os pacientes são os membros.
 */
export type Family = {
  id: string;
  /** Identificador livre e único (ex.: "Família 12", "Silva – Rua A"). */
  code: string;
  /** Comunidade (região de atendimento) à qual a família pertence. */
  communityId: string | null;
  /** Nome da comunidade (preenchido nas leituras). */
  community: string | null;
  /** Gerado pelos botões de teste (src/dev). */
  isTest: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Resumo para listagens e seleção. */
export type FamilySummary = Pick<Family, 'id' | 'code' | 'community' | 'isTest'> & {
  memberCount: number;
};

/** Referência exibida no paciente. */
export type FamilyRef = Pick<Family, 'id' | 'code' | 'community'>;

export type FamilyInput = { code: string; communityId: string };
