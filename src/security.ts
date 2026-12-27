const enc = new TextEncoder();
const dec = new TextDecoder();
export async function hash(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function randomToken(): string { return [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join(""); }
export async function passwordHash(password: string, salt = randomToken()): Promise<string> {
  const material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(salt),iterations:210_000}, material, 256);
  return `${salt}:${[...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("")}`;
}
export async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [salt, expected] = stored.split(":"); if (!salt || !expected) return false;
  const actual = (await passwordHash(password,salt)).split(":")[1];
  if (actual.length !== expected.length) return false;
  let diff=0; for(let i=0;i<actual.length;i++) diff |= actual.charCodeAt(i)^expected.charCodeAt(i);
  return diff===0;
}
function b64(bytes: Uint8Array): string { let s=""; for(const b of bytes)s+=String.fromCharCode(b); return btoa(s); }
function unb64(s: string): ArrayBuffer { const bytes=Uint8Array.from(atob(s), c=>c.charCodeAt(0)); return bytes.buffer as ArrayBuffer; }
export async function encrypt(value: string, secret: string): Promise<string> {
  if(secret.length<32) throw new Error("APP_ENCRYPTION_KEY must contain at least 32 characters");
  const material=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:enc.encode("web-cli-secrets-v1"),iterations:210_000},material,{name:"AES-GCM",length:256},false,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12)); const out=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(value));
  return `${b64(iv)}.${b64(new Uint8Array(out))}`;
}
export async function decrypt(value: string, secret: string): Promise<string> {
  if(secret.length<32) throw new Error("APP_ENCRYPTION_KEY must contain at least 32 characters");
  const [ivText,dataText]=value.split("."); if(!ivText||!dataText) throw new Error("Invalid encrypted value");
  const material=await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:enc.encode("web-cli-secrets-v1"),iterations:210_000},material,{name:"AES-GCM",length:256},false,["decrypt"]);
  return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(ivText)},key,unb64(dataText)));
}
export function validEmail(value: string): boolean { return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
export function validPassword(value: string): boolean { return value.length >= 12 && value.length <= 1024; }
