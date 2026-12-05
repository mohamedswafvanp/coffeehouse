import { SESSION_MAX_AGE, sessionSecret } from "@/lib/env";

export type Role = "ADMIN" | "SUPPLIER";

export type SessionPayload = {
  sub: string;
  role: Role;
  supplierId: string | null;
  name: string;
  iat: number;
  exp: number;
};

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function sign(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return toBase64Url(new Uint8Array(signature));
}

export async function createSessionToken(user: {
  id: string;
  role: string;
  supplierId: string | null;
  name: string;
}) {
  const role: Role = user.role === "ADMIN" ? "ADMIN" : "SUPPLIER";
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: user.id,
    role,
    supplierId: user.supplierId,
    name: user.name,
    iat: now,
    exp: now + SESSION_MAX_AGE[role],
  };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  return `${body}.${await sign(body)}`;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [body, signature] = parts;
  const expected = await sign(body);
  if (signature.length !== expected.length) return null;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(sessionSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
    fromBase64Url(signature) as BufferSource,
    encoder.encode(body) as BufferSource,
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as Partial<SessionPayload>;
    if (
      !payload.sub ||
      (payload.role !== "ADMIN" && payload.role !== "SUPPLIER") ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
      supplierId: payload.supplierId ?? null,
      name: payload.name ?? "",
      iat: payload.iat ?? 0,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function shouldRefreshSession(payload: SessionPayload) {
  const maxAge = SESSION_MAX_AGE[payload.role];
  return payload.exp - Math.floor(Date.now() / 1000) < maxAge / 2;
}
