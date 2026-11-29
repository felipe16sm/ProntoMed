import { randomUUID } from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import { bytesToHex } from '@/security/encoding';
import { LEGACY_PROFESSIONAL_ID } from '@/types/professional';
import { normalizeForSearch, normalizeName } from '@/utils/format';

export const DATABASE_NAME = 'prontomed.db';

export type Database = SQLite.SQLiteDatabase;

/** Migração em SQL puro ou em código (quando precisa de lógica, como normalizar acentos). */
type Migration = string | ((db: Database) => Promise<void>);

const MIGRATIONS: Migration[] = [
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
  // v4 — vários profissionais (médico, enfermagem, fisioterapia, nutrição, fono, psicologia).
  // O usuário e as senhas ficam no cofre (SecureStore); aqui ficam os dados de exibição.
  // O cadastro antigo (tabela medico) vira o primeiro profissional, com id fixo, e passa a
  // constar como autor das consultas e cadastros de pacientes já existentes.
  `CREATE TABLE professionals (
     id TEXT PRIMARY KEY NOT NULL,
     name TEXT NOT NULL CHECK (length(trim(name)) > 0),
     profession TEXT NOT NULL CHECK (profession IN
       ('medicina', 'enfermagem', 'fisioterapia', 'nutricao', 'fonoaudiologia', 'psicologia')),
     email TEXT,
     google_sub TEXT,
     google_email TEXT,
     google_linked_at TEXT,
     created_by TEXT REFERENCES professionals (id),
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   INSERT INTO professionals
     (id, name, profession, email, google_sub, google_email, google_linked_at, created_at, updated_at)
   SELECT '${LEGACY_PROFESSIONAL_ID}', nome, 'medicina', email, google_sub, google_email,
          google_vinculado_em, criado_em, atualizado_em
     FROM medico;
   ALTER TABLE consultations ADD COLUMN professional_id TEXT REFERENCES professionals (id);
   UPDATE consultations SET professional_id = '${LEGACY_PROFESSIONAL_ID}'
    WHERE EXISTS (SELECT 1 FROM professionals WHERE id = '${LEGACY_PROFESSIONAL_ID}');
   CREATE INDEX idx_consultations_professional ON consultations (professional_id);
   ALTER TABLE patients ADD COLUMN created_by TEXT REFERENCES professionals (id);
   UPDATE patients SET created_by = '${LEGACY_PROFESSIONAL_ID}'
    WHERE EXISTS (SELECT 1 FROM professionals WHERE id = '${LEGACY_PROFESSIONAL_ID}');
   DROP TABLE medico;`,
  // v5 — ficha de atendimento da ONG
  // Famílias: identificador livre e único (code_key = minúsculas/sem acentos) e comunidade.
  // Pacientes: família, CNS, comorbidades e medicações de uso crônico (dados atuais).
  // Consultas: SatO2, FR, SOAP (subjetivo/objetivo/plano; a avaliação já existia) e uma cópia
  // das comorbidades/medicações como estavam na data da consulta.
  `CREATE TABLE families (
     id TEXT PRIMARY KEY NOT NULL,
     code TEXT NOT NULL CHECK (length(trim(code)) > 0),
     code_key TEXT NOT NULL UNIQUE,
     community TEXT,
     created_by TEXT REFERENCES professionals (id),
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   );
   CREATE INDEX idx_families_community ON families (community);
   ALTER TABLE patients ADD COLUMN family_id TEXT REFERENCES families (id);
   ALTER TABLE patients ADD COLUMN cns TEXT CHECK (cns IS NULL OR length(cns) = 15);
   ALTER TABLE patients ADD COLUMN comorbidities TEXT;
   ALTER TABLE patients ADD COLUMN chronic_medications TEXT;
   CREATE INDEX idx_patients_family ON patients (family_id);
   CREATE UNIQUE INDEX idx_patients_cns ON patients (cns) WHERE cns IS NOT NULL;
   ALTER TABLE consultations ADD COLUMN spo2 INTEGER CHECK (spo2 IS NULL OR spo2 > 0);
   ALTER TABLE consultations ADD COLUMN respiratory_rate INTEGER
     CHECK (respiratory_rate IS NULL OR respiratory_rate > 0);
   ALTER TABLE consultations ADD COLUMN subjective TEXT;
   ALTER TABLE consultations ADD COLUMN objective TEXT;
   ALTER TABLE consultations ADD COLUMN plan TEXT;
   ALTER TABLE consultations ADD COLUMN comorbidities TEXT;
   ALTER TABLE consultations ADD COLUMN chronic_medications TEXT;`,
  // v6 — marcação de dados gerados para teste (botões de desenvolvimento, src/dev).
  `ALTER TABLE professionals ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));
   ALTER TABLE families ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));
   ALTER TABLE patients ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));
   ALTER TABLE consultations ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1));`,
  // v7 — comunidades como cadastro próprio (região de atendimento; futuramente com equipe).
  migrateToCommunities,
];

/**
 * v7: cria `communities` e liga cada família a uma comunidade (`families.community_id`).
 * As comunidades já digitadas nas famílias viram registros (nomes iguais sem diferenciar
 * maiúsculas/acentos são unificados). A coluna antiga `families.community` deixa de ser usada.
 */
async function migrateToCommunities(db: Database) {
  await db.execAsync(`
    CREATE TABLE communities (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      name_key TEXT NOT NULL UNIQUE,
      created_by TEXT REFERENCES professionals (id),
      is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    ALTER TABLE families ADD COLUMN community_id TEXT REFERENCES communities (id);
    CREATE INDEX idx_families_community_id ON families (community_id);
  `);

  const rows = await db.getAllAsync<{ id: string; community: string; is_test: number; created_by: string | null }>(
    `SELECT id, community, is_test, created_by FROM families
      WHERE community IS NOT NULL AND trim(community) <> '';`,
  );
  const byKey = new Map<string, { id: string; name: string; isTest: boolean; createdBy: string | null; families: string[] }>();
  for (const row of rows) {
    const name = normalizeName(row.community);
    const key = normalizeForSearch(name);
    const entry = byKey.get(key) ?? { id: randomUUID(), name, isTest: true, createdBy: row.created_by, families: [] };
    // Só é "de teste" se todas as famílias que a usam forem de teste.
    entry.isTest = entry.isTest && row.is_test === 1;
    entry.families.push(row.id);
    byKey.set(key, entry);
  }
  const now = new Date().toISOString();
  for (const [key, c] of byKey) {
    await db.runAsync(
      `INSERT INTO communities (id, name, name_key, created_by, is_test, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      c.id, c.name, key, c.createdBy, c.isTest ? 1 : 0, now, now,
    );
    for (const familyId of c.families) {
      await db.runAsync('UPDATE families SET community_id = ? WHERE id = ?;', c.id, familyId);
    }
  }
}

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
    await runMigrations(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

/** Aplica as migrações pendentes (até `targetVersion`, por padrão todas). Exportado para testes. */
export async function runMigrations(db: Database, targetVersion = MIGRATIONS.length) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const current = row?.user_version ?? 0;
  for (let version = current; version < targetVersion; version++) {
    // ATENÇÃO: nunca use withExclusiveTransactionAsync neste projeto. Ele abre uma conexão
    // nova, que não recebe o PRAGMA key do SQLCipher e enxerga/grava o arquivo sem a chave.
    const migration = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      if (typeof migration === 'string') await db.execAsync(migration);
      else await migration(db);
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
