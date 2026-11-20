import type { Database } from './database';

export type Medico = {
  nome: string;
  email: string;
  googleSub: string | null;
  googleEmail: string | null;
  googleVinculadoEm: string | null;
};

type MedicoRow = {
  nome: string;
  email: string;
  google_sub: string | null;
  google_email: string | null;
  google_vinculado_em: string | null;
};

export async function createMedico(db: Database, data: { nome: string; email: string }) {
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO medico (id, nome, email, criado_em, atualizado_em) VALUES (1, ?, ?, ?, ?);',
    data.nome,
    data.email,
    now,
    now,
  );
}

export async function getMedico(db: Database): Promise<Medico | null> {
  const row = await db.getFirstAsync<MedicoRow>(
    'SELECT nome, email, google_sub, google_email, google_vinculado_em FROM medico WHERE id = 1;',
  );
  if (!row) return null;
  return {
    nome: row.nome,
    email: row.email,
    googleSub: row.google_sub,
    googleEmail: row.google_email,
    googleVinculadoEm: row.google_vinculado_em,
  };
}

export async function setGoogleLink(
  db: Database,
  link: { sub: string; email: string } | null,
) {
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE medico
        SET google_sub = ?, google_email = ?, google_vinculado_em = ?, atualizado_em = ?
      WHERE id = 1;`,
    link?.sub ?? null,
    link?.email ?? null,
    link ? now : null,
    now,
  );
}
