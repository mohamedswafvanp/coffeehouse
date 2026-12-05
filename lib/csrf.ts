import { CSRF_COOKIE } from "@/lib/env";

export function generateCsrfToken() {
  return `${crypto.randomUUID()}${crypto.randomUUID().replace(/-/g, "")}`;
}

export function parseCookies(header: string | null) {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  }
  return result;
}

export function csrfCookieValue(request: Request) {
  return parseCookies(request.headers.get("cookie"))[CSRF_COOKIE] ?? null;
}

export function csrfHeaderValue(request: Request) {
  return request.headers.get("x-csrf-token");
}

export function isCsrfValid(request: Request) {
  const cookie = csrfCookieValue(request);
  const header = csrfHeaderValue(request);
  if (!cookie || !header || cookie.length !== header.length) return false;
  let mismatch = 0;
  for (let index = 0; index < cookie.length; index += 1) {
    mismatch |= cookie.charCodeAt(index) ^ header.charCodeAt(index);
  }
  return mismatch === 0;
}
