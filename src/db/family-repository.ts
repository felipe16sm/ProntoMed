/**
 * Famílias no SQLite (criptografado com SQLCipher — ver database.ts).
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
 * o número de famílias de uma ONG é pequeno).
 */
export async function listFamilies(
  db: Database,
  options: { search?: string; limit?: number } = {},
): Promise<FamilySummary[]> {
  const term = normalizeForSearch(options.search ?? '');
  const rows = await db.getAllAsync<SummaryRow>(
    `SELECT f.id, f.code, f.community, f.is_test, count(p.id) AS member_count
       FROM families f
       LEFT JOIN patients p ON p.family_id = f.id
      GROUP BY f.id
      ORDER BY f.code_key;`,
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
    community: string | null;
    is_test: number;
    created_at: string;
    updated_at: string;
  }>('SELECT id, code, community, is_test, created_at, updated_at FROM families WHERE id = ?;', id);
  return row
    ? {
        id: row.id,
        code: row.code,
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

/** Comunidades já usadas, das mais frequentes para as menos (para sugestões). */
export async function listCommunities(db: Database): Promise<string[]> {
  const rows = await db.getAllAsync<{ community: string }>(
    `SELECT community FROM families
      WHERE community IS NOT NULL AND community <> ''
      GROUP BY community
      ORDER BY count(*) DESC, community COLLATE NOCASE;`,
  );
  return rows.map((r) => r.community);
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
  const now = new Date().toISOString();
  const family: Family = {
    id: randomUUID(),
    code,
    community: input.community ? normalizeName(input.community) : null,
    isTest: options.isTest ?? false,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO families (id, code, code_key, community, created_by, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    family.id,
    family.code,
    familyCodeKey(family.code),
    family.community,
    createdBy,
    family.isTest ? 1 : 0,
    now,
    now,
  );
  return family;
}

export async function updateFamily(db: Database, id: string, input: FamilyInput): Promise<void> {
  const code = normalizeName(input.code);
  await assertCodeAvailable(db, code, id);
  const result = await db.runAsync(
    `UPDATE families SET code = ?, code_key = ?, community = ?, updated_at = ? WHERE id = ?;`,
    code,
    familyCodeKey(code),
    input.community ? normalizeName(input.community) : null,
    new Date().toISOString(),
    id,
  );
  if (result.changes === 0) throw new FamilyRepositoryError('NOT_FOUND', 'Família não encontrada.');
}
