import type { Author } from './professional';

export type Consultation = {
  id: string;
  patientId: string;
  /** Profissional que registrou a consulta (único que pode editá-la). */
  professionalId: string | null;
  /** Nome e área do autor (preenchido nas leituras). */
  author: Author | null;
  /** Data da consulta: AAAA-MM-DD */
  date: string;
  weightKg: number | null;
  heightCm: number | null;
  /** Pressão arterial em mmHg (sistólica/diastólica — ambas ou nenhuma). */
  bpSystolic: number | null;
  bpDiastolic: number | null;
  /** Frequência cardíaca em bpm. */
  heartRate: number | null;
  temperatureC: number | null;
  /** Saturação de O2 em %. */
  spo2: number | null;
  /** Frequência respiratória em irpm. */
  respiratoryRate: number | null;
  /** SOAP: Subjetivo. */
  subjective: string | null;
  /** SOAP: Objetivo. */
  objective: string | null;
  /** SOAP: Avaliação. */
  assessment: string | null;
  /** SOAP: Plano. */
  plan: string | null;
  /** Comorbidades como estavam na data da consulta. */
  comorbidities: string | null;
  /** Medicações de uso crônico como estavam na data da consulta. */
  chronicMedications: string | null;
  /** Gerado pelos botões de teste (src/dev). */
  isTest: boolean;
  /** ISO 8601 (UTC) */
  createdAt: string;
  /** ISO 8601 (UTC) */
  updatedAt: string;
};

/** Item da listagem do histórico: só a data (o detalhamento abre em outra tela). */
export type ConsultationListItem = Pick<
  Consultation,
  'id' | 'date' | 'createdAt' | 'isTest' | 'professionalId'
> & {
  /** Nome do profissional que registrou (usado no filtro; a linha da lista mostra só a data). */
  authorName: string | null;
};

/** Dados já validados e normalizados para gravação. */
export type ConsultationInput = Omit<
  Consultation,
  'id' | 'patientId' | 'professionalId' | 'author' | 'isTest' | 'createdAt' | 'updatedAt'
>;
