import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_MAX_AGE = 24 * 60 * 60;

function sign(value: string) {
  return createHmac("sha256", process.env.SESSION_SECRET || "dev-only-session-secret-change-me-3f9a7c2e8b1d6045")
    .update(value)
    .digest("base64url");
}

export function createPrintToken(jobId: string) {
  const payload = Buffer.from(JSON.stringify({ jobId, exp: Math.floor(Date.now() / 1000) + TOKEN_MAX_AGE })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyPrintToken(jobId: string, token: string | null) {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = sign(payload);
  if (expected.length !== signature.length) return false;
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      jobId: string;
      exp: number;
    };
    return decoded.jobId === jobId && decoded.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
