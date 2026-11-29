/**
 * Acesso aos pacientes no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Patient, PatientInput, PatientListItem, Sex } from '@/types/patient';
import type { Profession } from '@/types/professional';
import { normalizeForSearch } from '@/utils/format';

import type { Database } from './database';

type PatientRow = {
  id: string;
  name: string;
  birth_date: string | null;
  sex: Sex | null;
  phone: string | null;
  email: string | null;
  cpf: string | null;
  cns: string | null;
  family_id: string | null;
  comorbidities: string | null;
  chronic_medications: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  author_name: string | null;
  author_profession: Profession | null;
  family_code: string | null;
  family_community: string | null;
  is_test: number;
};

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    name: row.name,
    birthDate: row.birth_date,
    sex: row.sex,
    phone: row.phone,
    email: row.email,
    cpf: row.cpf,
    cns: row.cns,
    familyId: row.family_id,
    family:
      row.family_id && row.family_code
        ? { id: row.family_id, code: row.family_code, community: row.family_community }
        : null,
    comorbidities: row.comorbidities,
    chronicMedications: row.chronic_medications,
    createdBy:
      row.created_by && row.author_name && row.author_profession
        ? { id: row.created_by, name: row.author_name, profession: row.author_profession }
        : null,
    isTest: row.is_test === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Erro de regra de negócio, com mensagem pronta para o usuário. */
export class PatientRepositoryError extends Error {
  constructor(
    public readonly code: 'DUPLICATE_CPF' | 'DUPLICATE_CNS' | 'NOT_FOUND',
    message: string,
  ) {
    super(message);
    this.name = 'PatientRepositoryError';
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Lista pacientes, dos cadastros mais recentes para os mais antigos.
 * - `search`: filtra pelo nome ignorando maiúsculas/minúsculas e acentos.
 * - `professionalId`: só pacientes do profissional, isto é, que ele cadastrou ou atendeu
 *   (ao menos uma consulta registrada por ele).
 */
export async function listPatients(
  db: Database,
  options: { search?: string; professionalId?: string | null; limit?: number } = {},
): Promise<PatientListItem[]> {
  const term = normalizeForSearch(options.search ?? '');
  const professionalId = options.professionalId ?? null;
  const rows = await db.getAllAsync<Pick<PatientRow, 'id' | 'name' | 'created_at' | 'is_test'>>(
    `SELECT p.id, p.name, p.created_at, p.is_test FROM patients p
      WHERE (? = '' OR p.name_search LIKE ? ESCAPE '\\')
        AND (? IS NULL
             OR p.created_by = ?
             OR EXISTS (SELECT 1 FROM consultations c
                         WHERE c.patient_id = p.id AND c.professional_id = ?))
      ORDER BY p.created_at DESC LIMIT ?;`,
    term,
    `%${escapeLike(term)}%`,
    professionalId,
    professionalId,
    professionalId,
    options.limit ?? 500,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, isTest: r.is_test === 1 }));
}

export async function countPatients(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM patients;');
  return row?.n ?? 0;
}

export async function getPatientById(db: Database, id: string): Promise<Patient | null> {
  const row = await db.getFirstAsync<PatientRow>(
    `SELECT pa.id, pa.name, pa.birth_date, pa.sex, pa.phone, pa.email, pa.cpf, pa.cns,
            pa.family_id, pa.comorbidities, pa.chronic_medications, pa.created_at, pa.updated_at,
            pa.created_by, pa.is_test, pr.name AS author_name, pr.profession AS author_profession,
            f.code AS family_code, co.name AS family_community
       FROM patients pa
       LEFT JOIN professionals pr ON pr.id = pa.created_by
       LEFT JOIN families f ON f.id = pa.family_id
       LEFT JOIN communities co ON co.id = f.community_id
      WHERE pa.id = ?;`,
    id,
  );
  return row ? toPatient(row) : null;
}

/** CPF e CNS identificam uma pessoa: não podem se repetir entre pacientes. */
async function assertDocumentsAvailable(db: Database, input: PatientInput, exceptId?: string) {
  if (input.cpf) {
    const row = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM patients WHERE cpf = ? AND id IS NOT ?;',
      input.cpf,
      exceptId ?? null,
    );
    if (row) {
      throw new PatientRepositoryError('DUPLICATE_CPF', 'Já existe um paciente cadastrado com este CPF.');
    }
  }
  if (input.cns) {
    const row = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM patients WHERE cns = ? AND id IS NOT ?;',
      input.cns,
      exceptId ?? null,
    );
    if (row) {
      throw new PatientRepositoryError('DUPLICATE_CNS', 'Já existe um paciente cadastrado com este CNS.');
    }
  }
}

/**
 * Cadastra o paciente registrando quem o cadastrou (`createdBy`).
 * `isTest` marca dados gerados pelos botões de teste (src/dev).
 */
export async function createPatient(
  db: Database,
  input: PatientInput,
  createdBy: string,
  options: { isTest?: boolean } = {},
): Promise<string> {
  await assertDocumentsAvailable(db, input);
  const now = new Date().toISOString();
  const id = randomUUID();
  await db.runAsync(
    `INSERT INTO patients
       (id, name, name_search, birth_date, sex, phone, email, cpf, cns, family_id,
        comorbidities, chronic_medications, created_by, is_test, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    id,
    input.name,
    normalizeForSearch(input.name),
    input.birthDate,
    input.sex,
    input.phone,
    input.email,
    input.cpf,
    input.cns,
    input.familyId,
    input.comorbidities,
    input.chronicMedications,
    createdBy,
    options.isTest ? 1 : 0,
    now,
    now,
  );
  return id;
}

/** Atualiza os dados cadastrais do paciente. */
export async function updatePatient(db: Database, id: string, input: PatientInput): Promise<void> {
  await assertDocumentsAvailable(db, input, id);
  const result = await db.runAsync(
    `UPDATE patients
        SET name = ?, name_search = ?, birth_date = ?, sex = ?, phone = ?, email = ?, cpf = ?,
            cns = ?, family_id = ?, comorbidities = ?, chronic_medications = ?, updated_at = ?
      WHERE id = ?;`,
    input.name,
    normalizeForSearch(input.name),
    input.birthDate,
    input.sex,
    input.phone,
    input.email,
    input.cpf,
    input.cns,
    input.familyId,
    input.comorbidities,
    input.chronicMedications,
    new Date().toISOString(),
    id,
  );
  if (result.changes === 0) {
    throw new PatientRepositoryError('NOT_FOUND', 'Paciente não encontrado.');
  }
}

/** Atualiza só comorbidades e medicações de uso crônico (feito ao registrar uma consulta). */
export async function updatePatientHealth(
  db: Database,
  id: string,
  health: { comorbidities: string | null; chronicMedications: string | null },
): Promise<void> {
  await db.runAsync(
    `UPDATE patients SET comorbidities = ?, chronic_medications = ?, updated_at = ? WHERE id = ?;`,
    health.comorbidities,
    health.chronicMedications,
    new Date().toISOString(),
    id,
  );
}

// Exclusão: fora do escopo desta etapa. Quando for implementada, avaliar exclusão lógica
// (deleted_at), pois prontuários têm prazo legal de guarda (Lei 13.787/2018).
