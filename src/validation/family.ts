import type { FamilyInput } from '@/types/family';
import { normalizeName } from '@/utils/format';

export const FAMILY_CODE_MAX = 60;
export const COMMUNITY_NAME_MAX = 80;

export type FamilyFormValues = { code: string; communityId: string | null };
export type FamilyFormErrors = Partial<Record<'code' | 'community', string>>;

export function validateFamilyForm(
  values: FamilyFormValues,
): { ok: true; data: FamilyInput } | { ok: false; errors: FamilyFormErrors } {
  const code = normalizeName(values.code);
  const errors: FamilyFormErrors = {};
  if (!code) errors.code = 'Informe o identificador da família.';
  else if (code.length > FAMILY_CODE_MAX) errors.code = `Use no máximo ${FAMILY_CODE_MAX} caracteres.`;
  // Toda família pertence a uma comunidade (região de atendimento).
  if (!values.communityId) errors.community = 'Selecione a comunidade.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { code, communityId: values.communityId! } };
}

/** Nome da comunidade: obrigatório, até 80 caracteres. */
export function validateCommunityName(value: string): string | undefined {
  const name = normalizeName(value);
  if (!name) return 'Informe o nome da comunidade.';
  if (name.length > COMMUNITY_NAME_MAX) return `Use no máximo ${COMMUNITY_NAME_MAX} caracteres.`;
  return undefined;
}
