/**
 * Comunidades no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Community, CommunitySummary } from '@/types/community';
import { normalizeForSearch, normalizeName } from '@/utils/format';

import type { Database } from './database';

export class CommunityRepositoryError extends Error {
  constructor(
    public readonly code: 'DUPLICATE_NAME' | 'NOT_FOUND',
    message: string,
  ) {
    super(message);
    this.name = 'CommunityRepositoryError';
  }
}

/** Chave de unicidade do nome: "Vila Fátima" = "vila fatima". */
export function communityNameKey(name: string): string {
  return normalizeForSearch(name);
}

type SummaryRow = {
  id: string;
  name: string;
  is_test: number;
  family_count: number;
  patient_count: number;
};

/**
 * Comunidades em ordem alfabética, com o número de famílias e de pacientes.
 * A busca ignora maiúsculas e acentos (feita no JS; o número de comunidades é pequeno).
 */
export async function listCommunities(
  db: Database,
  options: { search?: string } = {},
): Promise<CommunitySummary[]> {
  const term = normalizeForSearch(options.search ?? '');
  const rows = await db.getAllAsync<SummaryRow>(
    `SELECT c.id, c.name, c.is_test,
            count(DISTINCT f.id) AS family_count,
            count(p.id) AS patient_count
       FROM communities c
       LEFT JOIN families f ON f.community_id = c.id
       LEFT JOIN patients p ON p.family_id = f.id
      GROUP BY c.id
      ORDER BY c.name_key;`,
  );
  return rows
    .map((r) => ({
      id: r.id,
      name: r.name,
      isTest: r.is_test === 1,
      familyCount: r.family_count,
      patientCount: r.patient_count,
    }))
    .filter((c) => !term || normalizeForSearch(c.name).includes(term));
}

export async function getCommunity(db: Database, id: string): Promise<Community | null> {
  const row = await db.getFirstAsync<{
    id: string;
    name: string;
    is_test: number;
    created_at: string;
    updated_at: string;
  }>('SELECT id, name, is_test, created_at, updated_at FROM communities WHERE id = ?;', id);
  return row
    ? {
        id: row.id,
        name: row.name,
        isTest: row.is_test === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    : null;
}

export async function findCommunityByName(db: Database, name: string): Promise<Community | null> {
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM communities WHERE name_key = ?;',
    communityNameKey(name),
  );
  return row ? getCommunity(db, row.id) : null;
}

async function assertNameAvailable(db: Database, name: string, exceptId?: string) {
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM communities WHERE name_key = ? AND id IS NOT ?;',
    communityNameKey(name),
    exceptId ?? null,
  );
  if (row) {
    throw new CommunityRepositoryError('DUPLICATE_NAME', 'Já existe uma comunidade com este nome.');
  }
}

/** `isTest` marca dados gerados pelos botões de teste (src/dev). */
export async function createCommunity(
  db: Database,
  input: { name: string },
  createdBy: string,
  options: { isTest?: boolean } = {},
): Promise<Community> {
  const name = normalizeName(input.name);
  await assertNameAvailable(db, name);
  const now = new Date().toISOString();
  const community: Community = {
    id: randomUUID(),
    name,
    isTest: options.isTest ?? false,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO communities (id, name, name_key, created_by, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    community.id,
    community.name,
    communityNameKey(name),
    createdBy,
    community.isTest ? 1 : 0,
    now,
    now,
  );
  return community;
}

/** Renomeia a comunidade (preparado para a futura tela de edição). */
export async function updateCommunity(db: Database, id: string, input: { name: string }) {
  const name = normalizeName(input.name);
  await assertNameAvailable(db, name, id);
  const result = await db.runAsync(
    'UPDATE communities SET name = ?, name_key = ?, updated_at = ? WHERE id = ?;',
    name,
    communityNameKey(name),
    new Date().toISOString(),
    id,
  );
  if (result.changes === 0) {
    throw new CommunityRepositoryError('NOT_FOUND', 'Comunidade não encontrada.');
  }
}
