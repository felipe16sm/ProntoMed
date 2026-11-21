import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  CryptoDigestAlgorithm,
  digest,
  getRandomBytes,
} from 'expo-crypto';
import { argon2, pbkdf2 } from 'react-native-quick-crypto';

import { concatBytes, utf8 } from './encoding';

export const KEY_LENGTH = 32; // 256 bits

export function randomBytes(length: number): Uint8Array {
  return getRandomBytes(length);
}

export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(data)));
}

export type Argon2idCost = { memoryKiB: number; passes: number; parallelism: number };

/**
 * Argon2id (RFC 9106) executado em código nativo (OpenSSL 3.6 via react-native-quick-crypto),
 * fora da thread de JavaScript.
 * `pepper` entra como o parâmetro "secret" (K) do Argon2, sem combinação manual.
 */
export function argon2idKey(
  secret: string,
  salt: Uint8Array,
  cost: Argon2idCost,
  pepper?: Uint8Array,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    argon2(
      'argon2id',
      {
        message: utf8(secret),
        nonce: salt,
        memory: cost.memoryKiB,
        passes: cost.passes,
        parallelism: cost.parallelism,
        tagLength: KEY_LENGTH,
        secret: pepper,
      },
      (err, key) => {
        if (err || !key || key.length !== KEY_LENGTH) {
          reject(err ?? new Error('Falha ao derivar a chave.'));
          return;
        }
        resolve(new Uint8Array(key));
      },
    );
  });
}

/** PBKDF2-HMAC-SHA256 — mantido apenas para ler cadastros antigos (antes do Argon2id). */
export function pbkdf2Sha256(
  secret: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    pbkdf2(utf8(secret), salt, iterations, KEY_LENGTH, 'sha256', (err, key) => {
      if (err || !key) {
        reject(err ?? new Error('Falha ao derivar a chave.'));
        return;
      }
      resolve(new Uint8Array(key));
    });
  });
}

/**
 * Formato legado (PBKDF2): combina a saída da KDF com o "pepper" guardado no Android Keystore.
 * Sem o pepper, um atacante que copie apenas os blobs não consegue testar senhas offline.
 */
export async function combineWithPepper(derived: Uint8Array, pepper: Uint8Array) {
  return sha256(concatBytes(utf8('prontomed:kek:v1'), derived, pepper));
}

/** Criptografa (AES-256-GCM) e devolve IV‖ciphertext‖tag em base64. */
export async function sealBytes(
  plaintext: Uint8Array,
  keyBytes: Uint8Array,
  aad: string,
): Promise<string> {
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = await aesEncryptAsync(plaintext, key, { additionalData: utf8(aad) });
  return (await sealed.combined('base64')) as string;
}

/** Descriptografa um blob gerado por {@link sealBytes}. Lança erro se a chave ou o AAD estiverem errados. */
export async function openSealed(
  combinedBase64: string,
  keyBytes: Uint8Array,
  aad: string,
): Promise<Uint8Array> {
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = AESSealedData.fromCombined(combinedBase64);
  const out = await aesDecryptAsync(sealed, key, {
    additionalData: utf8(aad),
    output: 'bytes',
  });
  return out as Uint8Array;
}
