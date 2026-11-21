/**
 * Derivação de chaves a partir de segredos digitados (senha e código de recuperação).
 *
 * Os parâmetros ficam gravados junto de cada chave embrulhada, o que permite
 * aumentar o custo no futuro e ler cadastros antigos (PBKDF2) sem perder dados.
 */
import { argon2idKey, combineWithPepper, pbkdf2Sha256, randomBytes, type Argon2idCost } from './crypto';
import { bytesToHex, hexToBytes, wipe } from './encoding';

export type KdfParams =
  | ({ alg: 'argon2id'; salt: string } & Argon2idCost)
  | { alg: 'pbkdf2-sha256'; salt: string; iterations: number };

/**
 * 64 MiB, 3 passagens, 1 lane: acima do mínimo da OWASP para Argon2id (19 MiB, t=2)
 * e próximo da 2ª recomendação da RFC 9106 (64 MiB, t=3). Em celulares intermediários
 * leva algumas centenas de milissegundos; em GPU, cada tentativa custa 64 MiB de memória.
 */
export const ARGON2ID_COST: Argon2idCost = { memoryKiB: 64 * 1024, passes: 3, parallelism: 1 };

const SALT_LENGTH = 16;

export function newKdfParams(): KdfParams {
  return { alg: 'argon2id', salt: bytesToHex(randomBytes(SALT_LENGTH)), ...ARGON2ID_COST };
}

export function isCurrentKdf(params: KdfParams): boolean {
  return (
    params.alg === 'argon2id' &&
    params.memoryKiB >= ARGON2ID_COST.memoryKiB &&
    params.passes >= ARGON2ID_COST.passes
  );
}

/** Deriva a KEK. O `pepper` (opcional) só é usado para a senha, nunca para o código de recuperação. */
export async function deriveKey(
  secret: string,
  params: KdfParams,
  pepper?: Uint8Array,
): Promise<Uint8Array> {
  const salt = hexToBytes(params.salt);
  if (params.alg === 'argon2id') {
    return argon2idKey(secret, salt, params, pepper);
  }
  // Formato legado.
  const derived = await pbkdf2Sha256(secret, salt, params.iterations);
  if (!pepper) return derived;
  try {
    return await combineWithPepper(derived, pepper);
  } finally {
    wipe(derived);
  }
}
