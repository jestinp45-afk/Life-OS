// AES-256-GCM with a key derived from the passphrase. The passphrase is never stored.
export type Box = { v: 1; salt: string; iv: string; data: string };
type Bytes = Uint8Array<ArrayBuffer>;

const b64 = (b: Bytes) => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const un64 = (s: string): Bytes => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const enc = (s: string) => new TextEncoder().encode(s) as Bytes;

export const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

export async function deriveKey(pass: string, salt: string) {
  const base = await crypto.subtle.importKey("raw", enc(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: un64(salt), iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function seal(text: string, key: CryptoKey, salt: string): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc(text));
  return { v: 1, salt, iv: b64(iv), data: b64(new Uint8Array(data)) };
}

// Throws if the passphrase is wrong or the data was altered.
export async function openBox(box: Box, key: CryptoKey) {
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(box.iv) }, key, un64(box.data)));
}
