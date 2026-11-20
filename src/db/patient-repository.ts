/**
 * Acesso aos pacientes no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Patient, PatientInput, PatientListItem, Sex } from '@/types/patient';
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
  created_at: string;
  updated_at: string;
};

const COLUMNS = 'id, name, birth_date, sex, phone, email, cpf, created_at, updated_at';

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    name: row.name,
    birthDate: row.birth_date,
    sex: row.sex,
    phone: row.phone,
    email: row.email,
    cpf: row.cpf,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Erro de regra de negócio, com mensagem pronta para o usuário. */
export class PatientRepositoryError extends Error {
  constructor(
    public readonly code: 'DUPLICATE_CPF' | 'NOT_FOUND',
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
 * Com `search`, filtra pelo nome ignorando maiúsculas/minúsculas e acentos.
 */
export async function listPatients(
  db: Database,
  options: { search?: string; limit?: number } = {},
): Promise<PatientListItem[]> {
  const term = normalizeForSearch(options.search ?? '');
  const limit = options.limit ?? 500;
  const rows = term
    ? await db.getAllAsync<Pick<PatientRow, 'id' | 'name' | 'created_at'>>(
        `SELECT id, name, created_at FROM patients
          WHERE name_search LIKE ? ESCAPE '\\'
          ORDER BY created_at DESC LIMIT ?;`,
        `%${escapeLike(term)}%`,
        limit,
      )
    : await db.getAllAsync<Pick<PatientRow, 'id' | 'name' | 'created_at'>>(
        'SELECT id, name, created_at FROM patients ORDER BY created_at DESC LIMIT ?;',
        limit,
      );
  return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at }));
}

export async function countPatients(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM patients;');
  return row?.n ?? 0;
}

export async function getPatientById(db: Database, id: string): Promise<Patient | null> {
  const row = await db.getFirstAsync<PatientRow>(`SELECT ${COLUMNS} FROM patients WHERE id = ?;`, id);
  return row ? toPatient(row) : null;
}

async function assertCpfAvailable(db: Database, cpf: string | null, exceptId?: string) {
  if (!cpf) return;
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM patients WHERE cpf = ? AND id IS NOT ?;',
    cpf,
    exceptId ?? null,
  );
  if (row) {
    throw new PatientRepositoryError('DUPLICATE_CPF', 'Já existe um paciente cadastrado com este CPF.');
  }
}

export async function createPatient(db: Database, input: PatientInput): Promise<Patient> {
  await assertCpfAvailable(db, input.cpf);
  const now = new Date().toISOString();
  const patient: Patient = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
  await db.runAsync(
    `INSERT INTO patients (${COLUMNS}, name_search)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    patient.id,
    patient.name,
    patient.birthDate,
    patient.sex,
    patient.phone,
    patient.email,
    patient.cpf,
    patient.createdAt,
    patient.updatedAt,
    normalizeForSearch(patient.name),
  );
  return patient;
}

/** Atualiza os dados cadastrais (preparado para a futura tela de edição). */
export async function updatePatient(db: Database, id: string, input: PatientInput): Promise<Patient> {
  await assertCpfAvailable(db, input.cpf, id);
  const updatedAt = new Date().toISOString();
  const result = await db.runAsync(
    `UPDATE patients
        SET name = ?, name_search = ?, birth_date = ?, sex = ?, phone = ?, email = ?, cpf = ?,
            updated_at = ?
      WHERE id = ?;`,
    input.name,
    normalizeForSearch(input.name),
    input.birthDate,
    input.sex,
    input.phone,
    input.email,
    input.cpf,
    updatedAt,
    id,
  );
  if (result.changes === 0) {
    throw new PatientRepositoryError('NOT_FOUND', 'Paciente não encontrado.');
  }
  const patient = await getPatientById(db, id);
  if (!patient) throw new PatientRepositoryError('NOT_FOUND', 'Paciente não encontrado.');
  return patient;
}

// Exclusão: fora do escopo desta etapa. Quando for implementada, avaliar exclusão lógica
// (deleted_at), pois prontuários têm prazo legal de guarda (Lei 13.787/2018).
