/**
 * Dados de exibição dos profissionais no banco criptografado.
 * Usuário e senha ficam no cofre (src/security/vault.ts), não aqui.
 */
import type { Profession, Professional } from '@/types/professional';

import type { Database } from './database';

type ProfessionalRow = {
  id: string;
  name: string;
  profession: Profession;
  email: string | null;
  google_sub: string | null;
  google_email: string | null;
  google_linked_at: string | null;
  created_by: string | null;
  is_test: number;
  created_at: string;
  updated_at: string;
};

const COLUMNS =
  'id, name, profession, email, google_sub, google_email, google_linked_at, created_by, is_test, ' +
  'created_at, updated_at';

function toProfessional(row: ProfessionalRow): Professional {
  return {
    id: row.id,
    name: row.name,
    profession: row.profession,
    email: row.email,
    googleSub: row.google_sub,
    googleEmail: row.google_email,
    googleLinkedAt: row.google_linked_at,
    createdBy: row.created_by,
    isTest: row.is_test === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function insertProfessional(
  db: Database,
  data: {
    id: string;
    name: string;
    profession: Profession;
    createdBy: string | null;
    isTest?: boolean;
  },
) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO professionals (id, name, profession, created_by, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    data.id,
    data.name,
    data.profession,
    data.createdBy,
    data.isTest ? 1 : 0,
    now,
    now,
  );
}

export async function deleteProfessional(db: Database, id: string) {
  await db.runAsync('DELETE FROM professionals WHERE id = ?;', id);
}

export async function getProfessional(db: Database, id: string): Promise<Professional | null> {
  const row = await db.getFirstAsync<ProfessionalRow>(
    `SELECT ${COLUMNS} FROM professionals WHERE id = ?;`,
    id,
  );
  return row ? toProfessional(row) : null;
}

/** Equipe em ordem alfabética. */
export async function listProfessionals(db: Database): Promise<Professional[]> {
  const rows = await db.getAllAsync<ProfessionalRow>(
    `SELECT ${COLUMNS} FROM professionals ORDER BY name COLLATE NOCASE;`,
  );
  return rows.map(toProfessional);
}

export async function setGoogleLink(
  db: Database,
  professionalId: string,
  link: { sub: string; email: string } | null,
) {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE professionals
        SET google_sub = ?, google_email = ?, google_linked_at = ?, updated_at = ?
      WHERE id = ?;`,
    link?.sub ?? null,
    link?.email ?? null,
    link ? now : null,
    now,
    professionalId,
  );
}
