/**
 * Clientseitige Verschlüsselung für den Gist-Sync (Abschnitt 14).
 * Passphrase → PBKDF2 (SHA-256) → AES-GCM-256. Der Klartext wird vorher mit gzip
 * komprimiert, damit auch ein langer Verlauf klein bleibt.
 * Die Passphrase verlässt das Gerät nie; im Gist liegen nur Salt, IV und Chiffrat.
 */

export const KDF_ITERATIONS = 310_000;

export interface Envelope {
  app: 'momentum';
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string; // base64
  iv: string; // base64
  gzip: boolean;
  data: string; // base64 (AES-GCM, inkl. Auth-Tag)
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('wrong-passphrase');
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const canGzip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(n));
}

export async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations = KDF_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Verschlüsselt einen Text. Mit `key`+`salt` wird ein bereits abgeleiteter Schlüssel wiederverwendet. */
export async function encryptText(
  text: string,
  passphrase: string,
  reuse?: { key: CryptoKey; salt: Uint8Array<ArrayBuffer>; iter: number },
): Promise<Envelope> {
  const salt = reuse?.salt ?? randomBytes(16);
  const iter = reuse?.iter ?? KDF_ITERATIONS;
  const key = reuse?.key ?? (await deriveKey(passphrase, salt, iter));
  const iv = randomBytes(12);
  const gzip = canGzip();
  const plain = gzip ? await pipe(enc.encode(text), new CompressionStream('gzip')) : enc.encode(text);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return { app: 'momentum', v: 1, kdf: 'PBKDF2-SHA256', iter, salt: toB64(salt), iv: toB64(iv), gzip, data: toB64(ct) };
}

export async function decryptText(env: Envelope, passphrase: string, key?: CryptoKey): Promise<string> {
  if (env?.app !== 'momentum' || env.v !== 1) throw new Error('invalid-envelope');
  const k = key ?? (await deriveKey(passphrase, fromB64(env.salt), env.iter));
  let plain: Uint8Array<ArrayBuffer>;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, k, fromB64(env.data)));
  } catch {
    // AES-GCM prüft die Integrität: falsche Passphrase oder manipulierte Daten
    throw new WrongPassphraseError();
  }
  if (env.gzip) {
    if (!canGzip()) throw new Error('gzip-unsupported');
    plain = await pipe(plain, new DecompressionStream('gzip'));
  }
  return dec.decode(plain);
}
