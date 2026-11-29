/**
 * Comunidade: região de atendimento (ex.: uma vila). Cada família pertence a uma comunidade.
 * Futuramente, cada comunidade terá uma equipe responsável.
 */
export type Community = {
  id: string;
  name: string;
  /** Gerado pelos botões de teste (src/dev). */
  isTest: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Resumo para listagens. */
export type CommunitySummary = Pick<Community, 'id' | 'name' | 'isTest'> & {
  familyCount: number;
  patientCount: number;
};

/** Referência para seleção/exibição. */
export type CommunityRef = Pick<Community, 'id' | 'name'>;
