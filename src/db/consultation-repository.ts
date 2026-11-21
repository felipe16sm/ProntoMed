/**
 * Acesso às consultas no SQLite (criptografado com SQLCipher — ver database.ts).
 * Toda consulta usa parâmetros (?), nunca concatenação de valores digitados.
 */
import { randomUUID } from 'expo-crypto';

import type { Consultation, ConsultationInput, ConsultationListItem } from '@/types/consultation';

import type { Database } from './database';

type ConsultationRow = {
  id: string;
  patient_id: string;
  date: string;
  weight_kg: number | null;
  height_cm: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  heart_rate: number | null;
  temperature_c: number | null;
  assessment: string | null;
  created_at: string;
  updated_at: string;
};

const COLUMNS =
  'id, patient_id, date, weight_kg, height_cm, bp_systolic, bp_diastolic, heart_rate, ' +
  'temperature_c, assessment, created_at, updated_at';

function toConsultation(row: ConsultationRow): Consultation {
  return {
    id: row.id,
    patientId: row.patient_id,
    date: row.date,
    weightKg: row.weight_kg,
    heightCm: row.height_cm,
    bpSystolic: row.bp_systolic,
    bpDiastolic: row.bp_diastolic,
    heartRate: row.heart_rate,
    temperatureC: row.temperature_c,
    assessment: row.assessment,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Histórico do paciente, da consulta mais recente para a mais antiga.
 * Traz só o necessário para a listagem — os dados clínicos são lidos no detalhamento.
 */
export async function listConsultations(
  db: Database,
  patientId: string,
): Promise<ConsultationListItem[]> {
  const rows = await db.getAllAsync<Pick<ConsultationRow, 'id' | 'date' | 'created_at'>>(
    `SELECT id, date, created_at FROM consultations
      WHERE patient_id = ?
      ORDER BY date DESC, created_at DESC;`,
    patientId,
  );
  return rows.map((r) => ({ id: r.id, date: r.date, createdAt: r.created_at }));
}

export async function getConsultationById(db: Database, id: string): Promise<Consultation | null> {
  const row = await db.getFirstAsync<ConsultationRow>(
    `SELECT ${COLUMNS} FROM consultations WHERE id = ?;`,
    id,
  );
  return row ? toConsultation(row) : null;
}

export async function createConsultation(
  db: Database,
  patientId: string,
  input: ConsultationInput,
): Promise<Consultation> {
  const now = new Date().toISOString();
  const consultation: Consultation = {
    id: randomUUID(),
    patientId,
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO consultations (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    consultation.id,
    consultation.patientId,
    consultation.date,
    consultation.weightKg,
    consultation.heightCm,
    consultation.bpSystolic,
    consultation.bpDiastolic,
    consultation.heartRate,
    consultation.temperatureC,
    consultation.assessment,
    consultation.createdAt,
    consultation.updatedAt,
  );
  return consultation;
}

/**
 * Atualiza uma consulta do paciente. O `updated_at` registra a última alteração
 * (o `created_at` original é preservado).
 */
export async function updateConsultation(
  db: Database,
  patientId: string,
  id: string,
  input: ConsultationInput,
): Promise<void> {
  const result = await db.runAsync(
    `UPDATE consultations
        SET date = ?, weight_kg = ?, height_cm = ?, bp_systolic = ?, bp_diastolic = ?,
            heart_rate = ?, temperature_c = ?, assessment = ?, updated_at = ?
      WHERE id = ? AND patient_id = ?;`,
    input.date,
    input.weightKg,
    input.heightCm,
    input.bpSystolic,
    input.bpDiastolic,
    input.heartRate,
    input.temperatureC,
    input.assessment,
    new Date().toISOString(),
    id,
    patientId,
  );
  if (result.changes === 0) {
    throw new Error('Consulta não encontrada.');
  }
}
