import { browserCrypto, fail, ToolProblem } from './core.ts';

const utf8 = new TextEncoder();
const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
export const MAX_TEXT = 2_000_000;
export const MAX_ENCODED = 16_000_000;

function subtle(): SubtleCrypto {
  const api = browserCrypto().subtle;
  if (!api) fail('secure');
  return api;
}

export function toBase64(bytes: Uint8Array, urlSafe = false): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const encoded = btoa(binary);
  return urlSafe ? encoded.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') : encoded;
}

export function fromBase64(value: string, urlSafe = false) {
  if (value.length > MAX_ENCODED) fail('tooLong');
  const clean = value.replace(/[\t\n\r\f ]/g, '');
  const valid = urlSafe ? /^[A-Za-z0-9_-]*={0,2}$/ : /^[A-Za-z0-9+/]*={0,2}$/;
  if (!valid.test(clean) || (clean.includes('=') && clean.length % 4 !== 0)) fail();
  const unpadded = clean.replace(/=+$/, '');
  if (unpadded.length % 4 === 1) fail();
  const standard = urlSafe ? unpadded.replaceAll('-', '+').replaceAll('_', '/') : unpadded;
  const binary = atob(standard);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (toBase64(bytes, urlSafe).replace(/=+$/, '') !== unpadded) fail();
  return bytes;
}

export function base64Text(value: string, decode: boolean, urlSafe: boolean): string {
  if (value.length > (decode ? MAX_ENCODED : MAX_TEXT)) fail('tooLong');
  try {
    return decode ? text.decode(fromBase64(value, urlSafe)) : toBase64(utf8.encode(value), urlSafe);
  } catch (error) {
    if (error instanceof ToolProblem) throw error;
    return fail();
  }
}

export type Base64Format = 'base64' | 'base64url' | 'dataUrl';
export const MAX_BASE64_FILE = 10 * 1024 * 1024;

const mediaTypePattern = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;

function safeMediaType(mediaType: string): string {
  return mediaTypePattern.test(mediaType) ? mediaType : 'application/octet-stream';
}

function base64Payload(value: string, format: Base64Format) {
  if (format !== 'dataUrl') {
    return { bytes: fromBase64(value, format === 'base64url'), mediaType: 'application/octet-stream' };
  }
  if (value.length > MAX_ENCODED) fail('tooLong');
  const data = /^data:([^,]*);base64,([\s\S]*)$/i.exec(value.trim());
  if (!data) fail();
  try {
    const type = data[1].split(';', 1)[0] || 'text/plain';
    return { bytes: fromBase64(decodeURIComponent(data[2])), mediaType: safeMediaType(type) };
  } catch (error) {
    if (error instanceof ToolProblem) throw error;
    return fail();
  }
}

export function base64ConvertText(value: string, decode: boolean, format: Base64Format): string {
  if (format !== 'dataUrl') return base64Text(value, decode, format === 'base64url');
  if (decode) {
    try {
      return text.decode(base64Payload(value, format).bytes);
    } catch (error) {
      if (error instanceof ToolProblem) throw error;
      return fail();
    }
  }
  if (value.length > MAX_TEXT) fail('tooLong');
  return `data:text/plain;charset=UTF-8;base64,${toBase64(utf8.encode(value))}`;
}

export async function encodeBase64File(file: Blob, format: Base64Format): Promise<string> {
  if (file.size > MAX_BASE64_FILE) fail('tooLong');
  const encoded = toBase64(new Uint8Array(await file.arrayBuffer()), format === 'base64url');
  return format === 'dataUrl' ? `data:${safeMediaType(file.type.split(';', 1)[0])};base64,${encoded}` : encoded;
}

export function decodeBase64File(value: string, format: Base64Format): Blob {
  const { bytes, mediaType } = base64Payload(value, format);
  if (bytes.length > MAX_BASE64_FILE) fail('tooLong');
  return new Blob([bytes], { type: mediaType });
}

export function urlText(value: string, decode: boolean, mode: 'component' | 'fullUrl' | 'formValue'): string {
  if (value.length > (decode ? MAX_ENCODED * 2 : MAX_TEXT)) fail('tooLong');
  try {
    if (mode === 'fullUrl') return decode ? decodeURI(value) : encodeURI(value);
    if (mode === 'formValue') {
      if (decode) return decodeURIComponent(value.replaceAll('+', ' '));
      return new URLSearchParams({ v: value }).toString().slice(2);
    }
    return decode ? decodeURIComponent(value) : encodeURIComponent(value);
  } catch {
    return fail();
  }
}

// v1 fixes the KDF parameters and the salt, IV, and authentication tag lengths.
const AES_VERSION = 'aesgcm-v1';
const AES_ITERATIONS = 600_000;
const AES_CONTEXT = utf8.encode(AES_VERSION);

async function aesKey(api: SubtleCrypto, passphrase: string, salt: BufferSource, usage: KeyUsage) {
  const material = await api.importKey('raw', utf8.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return api.deriveKey(
    { name: 'PBKDF2', salt, iterations: AES_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export async function aesText(value: string, passphrase: string, decrypt: boolean): Promise<string> {
  if (!passphrase) fail();
  if (passphrase.length > 4096 || value.length > (decrypt ? MAX_ENCODED : MAX_TEXT)) fail('tooLong');
  const api = subtle();
  if (decrypt) {
    try {
      const parts = value.trim().split('.');
      if (parts.length !== 4 || parts[0] !== AES_VERSION || parts.slice(1).some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) fail();
      const [salt, iv, payload] = parts.slice(1).map((part) => fromBase64(part, true));
      if (salt.length !== 16 || iv.length !== 12 || payload.length < 16) fail();
      const key = await aesKey(api, passphrase, salt, 'decrypt');
      return text.decode(await api.decrypt({ name: 'AES-GCM', iv, additionalData: AES_CONTEXT, tagLength: 128 }, key, payload));
    } catch {
      return fail('decryptError');
    }
  }
  const salt = browserCrypto().getRandomValues(new Uint8Array(16));
  const iv = browserCrypto().getRandomValues(new Uint8Array(12));
  const key = await aesKey(api, passphrase, salt, 'encrypt');
  const payload = await api.encrypt({ name: 'AES-GCM', iv, additionalData: AES_CONTEXT, tagLength: 128 }, key, utf8.encode(value));
  return [AES_VERSION, ...[salt, iv, new Uint8Array(payload)].map((part) => toBase64(part, true))].join('.');
}

export const shaAlgorithms = ['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as const;
export type ShaAlgorithm = (typeof shaAlgorithms)[number];
export type HashAlgorithm = ShaAlgorithm | 'MD5' | 'SHA3-256' | 'SHA3-512';
export type DigestFormat = 'hex' | 'base64' | 'base64url';

function encodeDigest(bytes: Uint8Array, format: DigestFormat): string {
  if (format !== 'hex') return toBase64(bytes, format === 'base64url');
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function digest(value: string | Blob, algorithm: HashAlgorithm, format: DigestFormat): Promise<string> {
  if (typeof value === 'string' && value.length > MAX_TEXT) fail('tooLong');
  if (typeof value === 'string' && algorithm !== 'MD5' && algorithm !== 'SHA3-256' && algorithm !== 'SHA3-512' && globalThis.crypto?.subtle) {
    return encodeDigest(new Uint8Array(await subtle().digest(algorithm, utf8.encode(value))), format);
  }
  const wasm = await import('hash-wasm');
  const hash = await (algorithm === 'MD5' ? wasm.createMD5()
    : algorithm === 'SHA-1' ? wasm.createSHA1()
    : algorithm === 'SHA-256' ? wasm.createSHA256()
    : algorithm === 'SHA-384' ? wasm.createSHA384()
    : algorithm === 'SHA-512' ? wasm.createSHA512()
    : wasm.createSHA3(algorithm === 'SHA3-256' ? 256 : 512));
  if (typeof value === 'string') {
    hash.update(utf8.encode(value));
  } else {
    const reader = value.stream().getReader();
    try {
      for (;;) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        hash.update(chunk);
      }
    } catch (error) {
      await reader.cancel();
      throw error;
    } finally {
      reader.releaseLock();
    }
  }
  return encodeDigest(hash.digest('binary'), format);
}

async function hmacKey(secret: string, value: string, algorithm: ShaAlgorithm, usage: KeyUsage) {
  if (!secret) fail();
  if (secret.length > 4096 || value.length > MAX_TEXT) fail('tooLong');
  const api = subtle();
  return api.importKey('raw', utf8.encode(secret), { name: 'HMAC', hash: algorithm }, false, [usage]);
}

export async function signHmac(value: string, secret: string, algorithm: ShaAlgorithm, format: DigestFormat): Promise<string> {
  const key = await hmacKey(secret, value, algorithm, 'sign');
  return encodeDigest(new Uint8Array(await subtle().sign('HMAC', key, utf8.encode(value))), format);
}

export async function verifyHmac(value: string, secret: string, algorithm: ShaAlgorithm, format: DigestFormat, signature: string): Promise<boolean> {
  const data = signature.trim();
  if (data.length > 256) fail('tooLong');
  const bytes = format === 'hex'
    ? /^[0-9a-f]+$/i.test(data) && data.length % 2 === 0
      ? Uint8Array.from(data.match(/../g)!, (byte) => parseInt(byte, 16))
      : fail()
    : fromBase64(data, format === 'base64url');
  if (!bytes.length) fail();
  const key = await hmacKey(secret, value, algorithm, 'verify');
  return subtle().verify('HMAC', key, bytes, utf8.encode(value));
}
