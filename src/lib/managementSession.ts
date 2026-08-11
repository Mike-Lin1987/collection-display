import "server-only";

export const MANAGEMENT_SESSION_COOKIE = "collection_management_session";
export const MANAGEMENT_SESSION_SECONDS = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function importSigningKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function digest(value: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

export async function passwordsMatch(candidate: string, expected: string) {
  const [candidateDigest, expectedDigest] = await Promise.all([digest(candidate), digest(expected)]);
  if (candidateDigest.byteLength !== expectedDigest.byteLength) return false;

  let difference = 0;
  for (let index = 0; index < candidateDigest.byteLength; index += 1) {
    difference |= candidateDigest[index] ^ expectedDigest[index];
  }
  return difference === 0;
}

export async function createManagementSessionToken(
  secret: string,
  now = Date.now(),
  lifetimeSeconds = MANAGEMENT_SESSION_SECONDS,
) {
  const expiresAt = Math.floor(now / 1000) + lifetimeSeconds;
  const nonce = crypto.randomUUID();
  const payload = `v1.${expiresAt}.${nonce}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", await importSigningKey(secret), encoder.encode(payload)),
  );
  return `${payload}.${toBase64Url(signature)}`;
}

export async function verifyManagementSessionToken(
  token: string,
  secret: string,
  now = Date.now(),
) {
  const [version, expiresAtText, nonce, signatureText, ...extra] = token.split(".");
  const expiresAt = Number(expiresAtText);
  if (
    version !== "v1" ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= Math.floor(now / 1000) ||
    !nonce ||
    !signatureText ||
    extra.length
  ) {
    return false;
  }

  try {
    return crypto.subtle.verify(
      "HMAC",
      await importSigningKey(secret),
      fromBase64Url(signatureText),
      encoder.encode(`${version}.${expiresAtText}.${nonce}`),
    );
  } catch {
    return false;
  }
}

function cookieValue(request: Request, name: string) {
  const prefix = `${name}=`;
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return trimmed.slice(prefix.length);
  }
  return null;
}

export async function hasValidManagementSession(
  request: Request,
  secret: string,
  now = Date.now(),
) {
  const token = cookieValue(request, MANAGEMENT_SESSION_COOKIE);
  return token ? verifyManagementSessionToken(token, secret, now) : false;
}
