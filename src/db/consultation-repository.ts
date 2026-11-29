/**
 * Acesso às consultas no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Consultation, ConsultationInput, ConsultationListItem } from '@/types/consultation';
import type { Profession } from '@/types/professional';

import type { Database } from './database';
import { updatePatientHealth } from './patient-repository';

/** Campos da ficha: propriedade do `ConsultationInput` → coluna. */
const DATA_FIELDS = [
  ['date', 'date'],
  ['bpSystolic', 'bp_systolic'],
  ['bpDiastolic', 'bp_diastolic'],
  ['spo2', 'spo2'],
  ['heartRate', 'heart_rate'],
  ['respiratoryRate', 'respiratory_rate'],
  ['temperatureC', 'temperature_c'],
  ['weightKg', 'weight_kg'],
  ['heightCm', 'height_cm'],
  ['subjective', 'subjective'],
  ['comorbidities', 'comorbidities'],
  ['chronicMedications', 'chronic_medications'],
  ['objective', 'objective'],
  ['assessment', 'assessment'],
  ['plan', 'plan'],
] as const satisfies readonly (readonly [keyof ConsultationInput, string])[];

type DataColumn = (typeof DATA_FIELDS)[number][1];

type ConsultationRow = Record<DataColumn, string | number | null> & {
  id: string;
  patient_id: string;
  professional_id: string | null;
  author_name: string | null;
  author_profession: Profession | null;
  is_test: number;
  created_at: string;
  updated_at: string;
};

function toConsultation(row: ConsultationRow): Consultation {
  const data = Object.fromEntries(
    DATA_FIELDS.map(([key, column]) => [key, row[column]]),
  ) as unknown as ConsultationInput;
  return {
    id: row.id,
    patientId: row.patient_id,
    professionalId: row.professional_id,
    author:
      row.professional_id && row.author_name && row.author_profession
        ? { id: row.professional_id, name: row.author_name, profession: row.author_profession }
        : null,
    ...data,
    isTest: row.is_test === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function values(input: ConsultationInput) {
  return DATA_FIELDS.map(([key]) => input[key]);
}

/**
 * Histórico do paciente, da consulta mais recente para a mais antiga.
 * Traz só o necessário para a listagem — os dados clínicos são lidos no detalhamento.
 */
export async function listConsultations(
  db: Database,
  patientId: string,
): Promise<ConsultationListItem[]> {
  const rows = await db.getAllAsync<{
    id: string;
    date: string;
    created_at: string;
    is_test: number;
    professional_id: string | null;
    author_name: string | null;
  }>(
    `SELECT c.id, c.date, c.created_at, c.is_test, c.professional_id, p.name AS author_name
       FROM consultations c
       LEFT JOIN professionals p ON p.id = c.professional_id
      WHERE c.patient_id = ?
      ORDER BY c.date DESC, c.created_at DESC;`,
    patientId,
  );
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    createdAt: r.created_at,
    isTest: r.is_test === 1,
    professionalId: r.professional_id,
    authorName: r.author_name,
  }));
}

export async function getConsultationById(db: Database, id: string): Promise<Consultation | null> {
  const columns = DATA_FIELDS.map(([, column]) => `c.${column}`).join(', ');
  const row = await db.getFirstAsync<ConsultationRow>(
    `SELECT c.id, c.patient_id, c.professional_id, ${columns}, c.is_test, c.created_at, c.updated_at,
            p.name AS author_name, p.profession AS author_profession
       FROM consultations c
       LEFT JOIN professionals p ON p.id = c.professional_id
      WHERE c.id = ?;`,
    id,
  );
  return row ? toConsultation(row) : null;
}

/**
 * Registra a consulta e atualiza no cadastro do paciente as comorbidades e medicações de uso
 * crônico informadas (a consulta guarda uma cópia de como estavam nesta data).
 */
export async function createConsultation(
  db: Database,
  patientId: string,
  professionalId: string,
  input: ConsultationInput,
  options: { isTest?: boolean } = {},
): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const columns = DATA_FIELDS.map(([, column]) => column).join(', ');
  const placeholders = DATA_FIELDS.map(() => '?').join(', ');
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO consultations
         (id, patient_id, professional_id, ${columns}, is_test, created_at, updated_at)
       VALUES (?, ?, ?, ${placeholders}, ?, ?, ?);`,
      id,
      patientId,
      professionalId,
      ...values(input),
      options.isTest ? 1 : 0,
      now,
      now,
    );
    await updatePatientHealth(db, patientId, {
      comorbidities: input.comorbidities,
      chronicMedications: input.chronicMedications,
    });
  });
  return id;
}

/**
 * Atualiza uma consulta do paciente. Só o profissional que a registrou pode editá-la.
 * O `updated_at` registra a última alteração (o `created_at` original é preservado).
 * Não altera o cadastro do paciente: corrigir uma consulta antiga não deve sobrescrever
 * as comorbidades/medicações atuais.
 */
export async function updateConsultation(
  db: Database,
  patientId: string,
  professionalId: string,
  id: string,
  input: ConsultationInput,
): Promise<void> {
  const assignments = DATA_FIELDS.map(([, column]) => `${column} = ?`).join(', ');
  const result = await db.runAsync(
    `UPDATE consultations
        SET ${assignments}, updated_at = ?
      WHERE id = ? AND patient_id = ? AND professional_id = ?;`,
    ...values(input),
    new Date().toISOString(),
    id,
    patientId,
    professionalId,
  );
  if (result.changes === 0) {
    throw new Error('Consulta não encontrada ou registrada por outro profissional.');
  }
}
