import crypto from "crypto";
import { NextRequest } from "next/server";

export const BACKEND_BASE_URL = (
  process.env.BACKEND_BASE_URL || "https://lipl-automata.onrender.com"
).replace(/\/+$/, "");

export const AUTH_COOKIE_NAME = "lipl_auth_token";

export function getTokenFromRequest(req: NextRequest): string | null {
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value?.trim();
  if (cookieToken) return cookieToken;
  const authHeader = req.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim() || null;
  }
  return null;
}

export function getBackendHeaders(
  token: string | null,
  extra: Record<string, string> = {}
): Headers {
  const headers = new Headers(extra);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  headers.set("X-Request-ID", `web-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`);
  return headers;
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-fA-F-]{36}$/.test(id.trim());
}
