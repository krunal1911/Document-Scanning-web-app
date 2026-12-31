import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  BACKEND_BASE_URL,
  getBackendHeaders,
  getTokenFromRequest,
} from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ session: null, user: null }, { status: 200 });
  }
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/auth/get-session`, {
      headers: getBackendHeaders(token, { Accept: "application/json" }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const out = NextResponse.json({ session: null, user: null }, { status: 200 });
      out.cookies.delete(AUTH_COOKIE_NAME);
      return out;
    }
    const text = await res.text();
    if (!text || text === "null") {
      const out = NextResponse.json({ session: null, user: null }, { status: 200 });
      out.cookies.delete(AUTH_COOKIE_NAME);
      return out;
    }
    return new NextResponse(text, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify session" },
      { status: 502 }
    );
  }
}
