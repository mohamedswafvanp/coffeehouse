export const SESSION_COOKIE = "coffee_session";
export const CSRF_COOKIE = "coffee_csrf";

export const SESSION_MAX_AGE = {
  ADMIN: 2 * 60 * 60,
  SUPPLIER: 12 * 60 * 60,
} as const;

export function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set to at least 32 characters in production");
  }
  return "dev-only-session-secret-change-me-3f9a7c2e8b1d6045";
}

export function agentApiKey() {
  const key = process.env.AGENT_API_KEY;
  if (key && key.length >= 16) return key;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AGENT_API_KEY must be set in production");
  }
  return "dev-only-agent-key-change-me-7b2e91c4";
}

export function cronSecret() {
  const secret = process.env.CRON_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("CRON_SECRET must be set in production");
  }
  return "dev-only-cron-secret-change-me-1c8d4f62";
}
