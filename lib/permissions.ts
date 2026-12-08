import type { Role } from "@/lib/session";

export const adminPagePrefixes = [
  "/dashboard",
  "/orders",
  "/expenses",
  "/suppliers",
  "/menu",
  "/reports",
  "/settings",
];

export const adminApiPrefixes = [
  "/api/dashboard",
  "/api/expenses",
  "/api/suppliers",
  "/api/reports",
  "/api/settings",
  "/api/print-jobs",
];

export function matches(path: string, prefixes: string[]) {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function isPublicPath(path: string) {
  return (
    path === "/" ||
    path === "/login" ||
    path === "/unauthorized" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path === "/offline" ||
    path.startsWith("/print/") ||
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/print-agent/") ||
    path.startsWith("/api/cron/")
  );
}

export function apiRole(path: string, method: string): Role | null {
  if (path.startsWith("/api/auth/")) return null;
  if (path.startsWith("/api/print-agent/") || path.startsWith("/api/cron/")) return null;
  if (matches(path, adminApiPrefixes)) return "ADMIN";
  if (path === "/api/menu" || path.startsWith("/api/menu/")) {
    return ["GET", "HEAD", "OPTIONS"].includes(method) ? null : "ADMIN";
  }
  if (path === "/api/orders" || path.startsWith("/api/orders/")) return null;
  return "ADMIN";
}

export function pageRole(path: string): Role | null {
  if (matches(path, adminPagePrefixes)) return "ADMIN";
  return null;
}
