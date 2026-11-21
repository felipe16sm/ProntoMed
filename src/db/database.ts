import * as SQLite from 'expo-sqlite';

import { bytesToHex } from '@/security/encoding';

export const DATABASE_NAME = 'prontomed.db';

export type Database = SQLite.SQLiteDatabase;

const MIGRATIONS: string[] = [
  // v1
  `CREATE TABLE medico (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     nome TEXT NOT NULL,
     email TEXT NOT NULL,
     google_sub TEXT,
     google_email TEXT,
     google_vinculado_em TEXT,
     criado_em TEXT NOT NULL,
     atualizado_em TEXT NOT NULL
   );`,
  // v2 — pacientes
  // Datas: created_at/updated_at em ISO 8601 UTC; birth_date como AAAA-MM-DD.
  // name_search: nome em minúsculas e sem acentos, para busca que ignora maiúsculas/acentos.
  `CREATE TABLE patients (
     id TEXT PRIMARY KEY NOT NULL,
     name TEXT NOT NULL CHECK (length(trim(name)) > 0),
     name_search TEXT NOT NULL,
     birth_date TEXT,
     sex TEXT CHECK (sex IN ('female', 'male', 'other')),
     phone TEXT,
     email TEXT,
     cpf TEXT CHECK (cpf IS NULL OR length(cpf) = 11),
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE INDEX idx_patients_created_at ON patients (created_at DESC);
   CREATE INDEX idx_patients_name_search ON patients (name_search);
   CREATE UNIQUE INDEX idx_patients_cpf ON patients (cpf) WHERE cpf IS NOT NULL;`,
  // v3 — consultas (histórico do paciente)
  // date: AAAA-MM-DD (data da consulta, escolhida pelo médico); medidas opcionais.
  `CREATE TABLE consultations (
     id TEXT PRIMARY KEY NOT NULL,
     patient_id TEXT NOT NULL REFERENCES patients (id) ON DELETE RESTRICT,
     date TEXT NOT NULL,
     weight_kg REAL CHECK (weight_kg IS NULL OR weight_kg > 0),
     height_cm REAL CHECK (height_cm IS NULL OR height_cm > 0),
     bp_systolic INTEGER CHECK (bp_systolic IS NULL OR bp_systolic > 0),
     bp_diastolic INTEGER CHECK (bp_diastolic IS NULL OR bp_diastolic > 0),
     heart_rate INTEGER CHECK (heart_rate IS NULL OR heart_rate > 0),
     temperature_c REAL CHECK (temperature_c IS NULL OR temperature_c > 0),
     assessment TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     CHECK ((bp_systolic IS NULL) = (bp_diastolic IS NULL))
   );
   CREATE INDEX idx_consultations_patient_date
     ON consultations (patient_id, date DESC, created_at DESC);`,
];

/**
 * Abre o banco criptografado com SQLCipher usando a chave bruta (DEK de 256 bits).
 * Falha (e fecha a conexão) se o SQLCipher não estiver no binário ou se a chave estiver errada.
 */
export async function openEncryptedDatabase(dek: Uint8Array): Promise<Database> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  try {
    // Chave bruta em hexadecimal: o SQLCipher usa os bytes diretamente, sem KDF própria.
    // O valor vem exclusivamente de bytesToHex, portanto não há risco de injeção.
    await db.execAsync(`PRAGMA key = "x'${bytesToHex(dek)}'";`);

    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version;');
    if (!cipher?.cipher_version) {
      throw new Error(
        'SQLCipher não está disponível neste build. O banco não seria criptografado; abortando.',
      );
    }

    // Lê o cabeçalho do banco: lança "file is not a database" se a chave estiver errada.
    await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master;');
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await migrate(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

async function migrate(db: Database) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    // ATENÇÃO: nunca use withExclusiveTransactionAsync neste projeto. Ele abre uma conexão
    // nova, que não recebe o PRAGMA key do SQLCipher e enxerga/grava o arquivo sem a chave.
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1};`);
    });
  }
}

export async function deleteDatabaseIfExists() {
  try {
    await SQLite.deleteDatabaseAsync(DATABASE_NAME);
  } catch {
    // não existia
  }
}
