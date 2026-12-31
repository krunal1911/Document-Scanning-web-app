import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  BACKEND_BASE_URL,
  getBackendHeaders,
  getTokenFromRequest,
} from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (token) {
    const backendOrigin = (() => {
      try {
        return process.env.BACKEND_AUTH_ORIGIN || `http://${new URL(BACKEND_BASE_URL).host}`;
      } catch {
        return BACKEND_BASE_URL;
      }
    })();
    await fetch(`${BACKEND_BASE_URL}/api/auth/sign-out`, {
      method: "POST",
      headers: getBackendHeaders(token, {
        "Content-Type": "application/json",
        Origin: backendOrigin,
      }),
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }).catch(() => undefined);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE_NAME);
  return res;
}
