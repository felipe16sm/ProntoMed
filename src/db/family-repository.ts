/**
 * Famílias (residências) no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Family, FamilyInput, FamilySummary } from '@/types/family';
import type { PatientListItem } from '@/types/patient';
import { normalizeForSearch, normalizeName } from '@/utils/format';

import type { Database } from './database';

export class FamilyRepositoryError extends Error {
  constructor(
    public readonly code: 'DUPLICATE_CODE' | 'NOT_FOUND',
    message: string,
  ) {
    super(message);
    this.name = 'FamilyRepositoryError';
  }
}

/** Chave de unicidade do identificador: "Família 12" = "familia 12". */
export function familyCodeKey(code: string): string {
  return normalizeForSearch(code);
}

type SummaryRow = {
  id: string;
  code: string;
  community: string | null;
  member_count: number;
  is_test: number;
};

/**
 * Famílias por identificador ou comunidade, em ordem alfabética do identificador.
 * A busca ignora maiúsculas e acentos (feita no JS: o LOWER do SQLite não trata acentos;
 * o número de famílias de uma ONG é pequeno). `communityId` restringe a uma comunidade.
 */
export async function listFamilies(
  db: Database,
  options: { search?: string; communityId?: string; limit?: number } = {},
): Promise<FamilySummary[]> {
  const term = normalizeForSearch(options.search ?? '');
  const rows = await db.getAllAsync<SummaryRow>(
    `SELECT f.id, f.code, c.name AS community, f.is_test, count(p.id) AS member_count
       FROM families f
       LEFT JOIN communities c ON c.id = f.community_id
       LEFT JOIN patients p ON p.family_id = f.id
      WHERE ? IS NULL OR f.community_id = ?
      GROUP BY f.id
      ORDER BY f.code_key;`,
    options.communityId ?? null,
    options.communityId ?? null,
  );
  return rows
    .map((r) => ({
      id: r.id,
      code: r.code,
      community: r.community,
      memberCount: r.member_count,
      isTest: r.is_test === 1,
    }))
    .filter(
      (f) =>
        !term ||
        normalizeForSearch(f.code).includes(term) ||
        normalizeForSearch(f.community ?? '').includes(term),
    )
    .slice(0, options.limit ?? 500);
}

export async function getFamily(db: Database, id: string): Promise<Family | null> {
  const row = await db.getFirstAsync<{
    id: string;
    code: string;
    community_id: string | null;
    community: string | null;
    is_test: number;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT f.id, f.code, f.community_id, c.name AS community, f.is_test, f.created_at, f.updated_at
       FROM families f
       LEFT JOIN communities c ON c.id = f.community_id
      WHERE f.id = ?;`,
    id,
  );
  return row
    ? {
        id: row.id,
        code: row.code,
        communityId: row.community_id,
        community: row.community,
        isTest: row.is_test === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    : null;
}

/** Membros da família, em ordem alfabética. */
export async function listFamilyMembers(db: Database, familyId: string): Promise<PatientListItem[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; created_at: string; is_test: number }>(
    'SELECT id, name, created_at, is_test FROM patients WHERE family_id = ? ORDER BY name_search;',
    familyId,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, isTest: r.is_test === 1 }));
}

async function assertCodeAvailable(db: Database, code: string, exceptId?: string) {
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM families WHERE code_key = ? AND id IS NOT ?;',
    familyCodeKey(code),
    exceptId ?? null,
  );
  if (row) {
    throw new FamilyRepositoryError('DUPLICATE_CODE', 'Já existe uma família com este identificador.');
  }
}

/** `isTest` marca dados gerados pelos botões de teste (src/dev). */
export async function createFamily(
  db: Database,
  input: FamilyInput,
  createdBy: string,
  options: { isTest?: boolean } = {},
): Promise<Family> {
  const code = normalizeName(input.code);
  await assertCodeAvailable(db, code);
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO families (id, code, code_key, community_id, created_by, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    id,
    code,
    familyCodeKey(code),
    input.communityId,
    createdBy,
    options.isTest ? 1 : 0,
    now,
    now,
  );
  const family = await getFamily(db, id);
  if (!family) throw new FamilyRepositoryError('NOT_FOUND', 'Família não encontrada.');
  return family;
}

export async function updateFamily(db: Database, id: string, input: FamilyInput): Promise<void> {
  const code = normalizeName(input.code);
  await assertCodeAvailable(db, code, id);
  const result = await db.runAsync(
    `UPDATE families SET code = ?, code_key = ?, community_id = ?, updated_at = ? WHERE id = ?;`,
    code,
    familyCodeKey(code),
    input.communityId,
    new Date().toISOString(),
    id,
  );
  if (result.changes === 0) throw new FamilyRepositoryError('NOT_FOUND', 'Família não encontrada.');
}
