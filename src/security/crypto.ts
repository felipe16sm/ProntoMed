import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  CryptoDigestAlgorithm,
  digest,
  getRandomBytes,
} from 'expo-crypto';
import { pbkdf2 } from 'react-native-quick-crypto';

import { concatBytes, utf8 } from './encoding';

export const KEY_LENGTH = 32; // 256 bits

export function randomBytes(length: number): Uint8Array {
  return getRandomBytes(length);
}

export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(data)));
}

/** PBKDF2-HMAC-SHA256 executado em código nativo (react-native-quick-crypto). */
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
 * Combina a saída da KDF com o "pepper" guardado no Android Keystore.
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
