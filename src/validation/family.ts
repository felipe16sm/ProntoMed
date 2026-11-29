import type { FamilyInput } from '@/types/family';
import { normalizeName } from '@/utils/format';

export const FAMILY_CODE_MAX = 60;
export const COMMUNITY_MAX = 80;

export type FamilyFormValues = { code: string; community: string };
export type FamilyFormErrors = Partial<Record<keyof FamilyFormValues, string>>;

export function validateFamilyForm(
  values: FamilyFormValues,
): { ok: true; data: FamilyInput } | { ok: false; errors: FamilyFormErrors } {
  const code = normalizeName(values.code);
  const community = normalizeName(values.community);
  const errors: FamilyFormErrors = {};
  if (!code) errors.code = 'Informe o identificador da família.';
  else if (code.length > FAMILY_CODE_MAX) errors.code = `Use no máximo ${FAMILY_CODE_MAX} caracteres.`;
  // Toda família pertence a uma comunidade (região de atendimento).
  if (!community) errors.community = 'Informe a comunidade.';
  else if (community.length > COMMUNITY_MAX) errors.community = `Use no máximo ${COMMUNITY_MAX} caracteres.`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { code, community } };
}
