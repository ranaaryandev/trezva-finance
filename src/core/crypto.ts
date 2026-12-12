import type { EncryptedEnvelope } from './types';

export const PBKDF2_ITERATIONS = 200_000;

export function isWebCryptoSupported(): boolean {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  return Boolean(c && c.subtle && typeof TextEncoder === 'function');
}

export function bytesToBase64(uint8: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < uint8.length; i += chunk) {
    bin += String.fromCharCode(...uint8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function generateSalt16(): Uint8Array {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  return salt;
}

export async function deriveAesKey(password: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload(
  payload: unknown,
  key: CryptoKey,
  saltBytes: Uint8Array,
  version: number
): Promise<EncryptedEnvelope> {
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoded
  );
  return {
    v: version,
    s: bytesToBase64(saltBytes),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf))
  };
}

export async function decryptEnvelope(
  envelope: EncryptedEnvelope,
  password: string
): Promise<{ raw: unknown; key: CryptoKey; saltBytes: Uint8Array }> {
  if (
    !envelope ||
    typeof envelope.s !== 'string' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.ct !== 'string'
  ) {
    throw new Error('INVALID_ENVELOPE');
  }

  let saltBytes: Uint8Array;
  let ivBytes: Uint8Array;
  let ctBytes: Uint8Array;
  try {
    saltBytes = base64ToBytes(envelope.s);
    ivBytes = base64ToBytes(envelope.iv);
    ctBytes = base64ToBytes(envelope.ct);
  } catch {
    throw new Error('INVALID_ENVELOPE');
  }

  if (saltBytes.length !== 16 || ivBytes.length !== 12 || ctBytes.length < 16) {
    throw new Error('INVALID_ENVELOPE');
  }

  const key = await deriveAesKey(password, saltBytes);
  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes as BufferSource },
      key,
      ctBytes as BufferSource
    );
  } catch {
    throw new Error('WRONG_PASSWORD');
  }

  try {
    const text = new TextDecoder().decode(plainBuf);
    return { raw: JSON.parse(text), key, saltBytes };
  } catch {
    throw new Error('CORRUPT_PLAINTEXT');
  }
}
