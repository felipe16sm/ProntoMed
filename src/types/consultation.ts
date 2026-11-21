export type Consultation = {
  id: string;
  patientId: string;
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
  /** Texto livre do médico. */
  assessment: string | null;
  /** ISO 8601 (UTC) */
  createdAt: string;
  /** ISO 8601 (UTC) */
  updatedAt: string;
};

/** Item da listagem do histórico: só a data (o detalhamento abre em outra tela). */
export type ConsultationListItem = Pick<Consultation, 'id' | 'date' | 'createdAt'>;

/** Dados já validados e normalizados para gravação. */
export type ConsultationInput = Omit<Consultation, 'id' | 'patientId' | 'createdAt' | 'updatedAt'>;
