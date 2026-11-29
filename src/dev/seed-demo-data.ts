/**
 * SOMENTE PARA TESTES — gera famílias, pacientes e atendimentos fictícios.
 * Usado apenas em builds de desenvolvimento (__DEV__). Remover antes de ir para produção.
 *
 * Os dados são inventados: nomes combinados aleatoriamente e sem CPF/CNS, para não haver
 * risco de coincidir com documentos de pessoas reais.
 */
import { createCommunity, findCommunityByName } from '@/db/community-repository';
import { createConsultation } from '@/db/consultation-repository';
import type { Database } from '@/db/database';
import { FamilyRepositoryError, createFamily } from '@/db/family-repository';
import { createPatient } from '@/db/patient-repository';
import { createAccount } from '@/security/vault';
import { PROFESSIONS } from '@/types/professional';
import type { ConsultationInput } from '@/types/consultation';
import type { Sex } from '@/types/patient';

const FIRST_NAMES: [string, Sex][] = [
  ['Ana', 'female'], ['Maria', 'female'], ['Joana', 'female'], ['Luzia', 'female'],
  ['Rita', 'female'], ['Helena', 'female'], ['Cecília', 'female'], ['Beatriz', 'female'],
  ['José', 'male'], ['João', 'male'], ['Pedro', 'male'], ['Antônio', 'male'],
  ['Benedito', 'male'], ['Lucas', 'male'], ['Miguel', 'male'], ['Rafael', 'male'],
];
const SURNAMES = ['Ficticio', 'Exemplo', 'Teste', 'Modelo', 'Simulado', 'Demonstração'];
const MIDDLE = ['da Silva', 'dos Santos', 'de Souza', 'Pereira', 'Oliveira', 'Lima', 'Costa'];
/** Comunidades atendidas pela ONG (mapa do território de atuação). */
const COMMUNITIES = [
  'Aldeia Indígena Kuaray Guatá Porã',
  'Caçada',
  'Saco da Rita',
  'Sibuí',
  'Vila Fátima',
  'Puruquara',
  'Tibicanga',
  'Bertioga',
  'Guapicum',
  'Taquanduva',
  'Ilha Rasa',
  'Massarapuã',
  'Vila Mariana',
  'Canudal',
  'Praia Deserta do Superagui',
  'Laranjeiras',
  'Barbados',
  'Saco do Morro',
  "Aldeia Indígena Vy'a",
  'Aldeia Indígena Pindoty (Ilha da Cotinga)',
  'Vila das Peças',
  'Vila do Superagui',
];

const COMORBIDITIES = [null, null, 'HAS', 'DM2', 'HAS, DM2', 'Asma', 'Hipotireoidismo', 'DPOC'];
const MEDICATIONS: Record<string, string> = {
  HAS: 'Losartana 50 mg 1x/dia',
  DM2: 'Metformina 850 mg 2x/dia',
  'HAS, DM2': 'Losartana 50 mg 1x/dia; Metformina 850 mg 2x/dia',
  Asma: 'Budesonida + formoterol inalatório 2x/dia',
  Hipotireoidismo: 'Levotiroxina 50 mcg em jejum',
  DPOC: 'Tiotrópio inalatório 1x/dia',
};
const SUBJECTIVE = [
  'Refere cefaleia frontal há 3 dias, sem febre.',
  'Retorno para acompanhamento. Sem queixas no momento.',
  'Tosse produtiva há 1 semana, nega dispneia.',
  'Dor lombar após esforço físico, piora ao se movimentar.',
  'Refere tontura ocasional ao levantar.',
  'Queixa de cansaço e sono irregular.',
];
const OBJECTIVE = [
  'BEG, corado, hidratado, eupneico. AC: RCR 2T BNF. AR: MV+ sem RA.',
  'BEG, afebril. Orofaringe hiperemiada, sem placas.',
  'Dor à palpação de musculatura paravertebral lombar, Lasègue negativo.',
  'Sem alterações ao exame físico.',
];
const ASSESSMENT = [
  'Quadro estável.',
  'Provável infecção de vias aéreas superiores.',
  'Lombalgia mecânica.',
  'Hipertensão controlada.',
  'Glicemia a reavaliar.',
];
const PLAN = [
  'Orientações gerais. Retorno em 30 dias.',
  'Sintomáticos, hidratação e repouso. Retornar se piora.',
  'Manter medicações em uso. Solicitar exames de rotina.',
  'Orientado sobre alongamentos. Reavaliar em 15 dias.',
];

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const between = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const maybe = <T>(value: T, chance = 0.8): T | null => (Math.random() < chance ? value : null);

/** Cópia embaralhada (Fisher–Yates). */
function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function randomBirthDate(): string {
  return `${between(1945, 2018)}-${String(between(1, 12)).padStart(2, '0')}-${String(between(1, 28)).padStart(2, '0')}`;
}

function randomConsultation(date: string, comorbidities: string | null): ConsultationInput {
  const adultish = Math.random() < 0.9;
  return {
    date,
    bpSystolic: maybe(between(105, 160)),
    bpDiastolic: null, // preenchida abaixo junto com a sistólica
    spo2: maybe(between(93, 99)),
    heartRate: maybe(between(60, 105)),
    respiratoryRate: maybe(between(12, 22)),
    temperatureC: maybe(Number((36 + Math.random() * 2).toFixed(1)), 0.5),
    weightKg: adultish ? maybe(Number((50 + Math.random() * 45).toFixed(1))) : null,
    heightCm: adultish ? maybe(between(150, 190), 0.6) : null,
    subjective: pick(SUBJECTIVE),
    comorbidities,
    chronicMedications: comorbidities ? MEDICATIONS[comorbidities] ?? null : null,
    objective: maybe(pick(OBJECTIVE)),
    assessment: pick(ASSESSMENT),
    plan: maybe(pick(PLAN)),
  };
}

/**
 * Garante que as comunidades do mapa existam. As que faltarem são criadas marcadas como teste
 * (o app de produção começa sem comunidades). Devolve os ids na ordem de COMMUNITIES.
 */
async function ensureTestCommunities(db: Database, professionalId: string): Promise<string[]> {
  const ids: string[] = [];
  for (const name of COMMUNITIES) {
    const existing = await findCommunityByName(db, name);
    ids.push(existing ? existing.id : (await createCommunity(db, { name }, professionalId, { isTest: true })).id);
  }
  return ids;
}

/** Cria uma família com identificador ainda não usado ("Família teste N"). */
async function createUniqueFamily(db: Database, professionalId: string, communityId: string) {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      return await createFamily(
        db,
        { code: `Família teste ${between(1, 999)}`, communityId },
        professionalId,
        { isTest: true },
      );
    } catch (e) {
      if (!(e instanceof FamilyRepositoryError && e.code === 'DUPLICATE_CODE')) throw e;
    }
  }
  throw new Error('Não foi possível gerar um identificador de família livre.');
}

export type SeedResult = { families: number; patients: number; consultations: number };

/** Gera dados fictícios em nome do profissional logado. */
export async function seedDemoData(
  db: Database,
  professionalId: string,
  options: { families?: number } = {},
): Promise<SeedResult> {
  const result: SeedResult = { families: 0, patients: 0, consultations: 0 };
  const familyCount = options.families ?? 4;
  // Cada família pertence a uma comunidade; num mesmo lote, comunidades diferentes.
  const communities = shuffled(await ensureTestCommunities(db, professionalId));

  for (let f = 0; f < familyCount; f++) {
    const communityId = communities[f % communities.length];
    const family = await createUniqueFamily(db, professionalId, communityId);
    result.families++;
    const surname = pick(SURNAMES);

    for (let m = 0, members = between(2, 4); m < members; m++) {
      const [first, sex] = pick(FIRST_NAMES);
      const comorbidities = pick(COMORBIDITIES);
      const patientId = await createPatient(
        db,
        {
          name: `${first} ${pick(MIDDLE)} ${surname}`,
          birthDate: maybe(randomBirthDate(), 0.9),
          sex,
          phone: null,
          email: null,
          cpf: null,
          cns: null,
          familyId: family.id,
          comorbidities: null,
          chronicMedications: null,
        },
        professionalId,
        { isTest: true },
      );
      result.patients++;

      // Consultas em datas passadas distintas, da mais antiga para a mais recente.
      const days = Array.from({ length: between(1, 4) }, () => between(1, 365)).sort((a, b) => b - a);
      for (const daysAgo of new Set(days)) {
        const input = randomConsultation(isoDaysAgo(daysAgo), comorbidities);
        if (input.bpSystolic !== null) input.bpDiastolic = between(60, input.bpSystolic - 30);
        await createConsultation(db, patientId, professionalId, input, { isTest: true });
        result.consultations++;
      }
    }
  }
  return result;
}

// ───────────────────────── profissional de teste ─────────────────────────

/** Senha de TODOS os profissionais de teste (propositalmente trivial). */
export const TEST_PROFESSIONAL_PASSWORD = '1234';

const TEST_PRO_FIRST = ['Carla', 'Bruno', 'Paula', 'Diego', 'Lívia', 'Marcos', 'Sofia', 'Tiago'];

export type TestProfessionalResult = {
  name: string;
  username: string;
  password: string;
  profession: string;
  seed: SeedResult;
  /** Atendimentos registrados por ele em pacientes de teste já existentes. */
  rotationConsultations: number;
};

/**
 * Cria um profissional de teste (senha "1234") e gera atendimentos em nome dele:
 * famílias/pacientes novos e também atendimentos em pacientes de teste já existentes,
 * simulando a rotação de profissionais. Exige a senha de quem está logado (para obter a
 * chave do banco, como no cadastro normal de profissional).
 */
export async function createTestProfessional(
  db: Database,
  creatorId: string,
  creatorPassword: string,
): Promise<TestProfessionalResult> {
  const first = pick(TEST_PRO_FIRST);
  const surname = pick(SURNAMES);
  const profession = pick(PROFESSIONS);
  const suffix = String(between(100, 999));
  const { account } = await createAccount(db, creatorId, creatorPassword, {
    name: `${first} ${surname} ${suffix}`,
    profession: profession.value,
    username: `teste.${first.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()}${suffix}`,
    password: TEST_PROFESSIONAL_PASSWORD,
    isTest: true,
  });

  const seed = await seedDemoData(db, account.id, { families: 2 });

  // Rotação: atendimentos do novo profissional em pacientes de teste de outras famílias.
  const others = await db.getAllAsync<{ id: string; comorbidities: string | null }>(
    `SELECT id, comorbidities FROM patients
      WHERE is_test = 1 AND (created_by IS NULL OR created_by <> ?)
      ORDER BY random() LIMIT 5;`,
    account.id,
  );
  for (const patient of others) {
    const input = randomConsultation(isoDaysAgo(between(0, 30)), patient.comorbidities);
    if (input.bpSystolic !== null) input.bpDiastolic = between(60, input.bpSystolic - 30);
    await createConsultation(db, patient.id, account.id, input, { isTest: true });
  }

  return {
    name: account.name,
    username: account.username,
    password: TEST_PROFESSIONAL_PASSWORD,
    profession: profession.label,
    seed,
    rotationConsultations: others.length,
  };
}
