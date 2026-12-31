import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  BACKEND_BASE_URL,
  getBackendHeaders,
  getTokenFromRequest,
} from "@/lib/backend";

export const dynamic = "force-dynamic";

function defaultBackendOrigin(): string {
  try {
    const u = new URL(BACKEND_BASE_URL);
    return process.env.BACKEND_AUTH_ORIGIN || `http://${u.host}`;
  } catch {
    return BACKEND_BASE_URL;
  }
}

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Current password and new password are required." },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    const origin = defaultBackendOrigin();
    const call = (o: string) =>
      fetch(`${BACKEND_BASE_URL}/api/auth/change-password`, {
        method: "POST",
        headers: getBackendHeaders(token, {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: o,
        }),
        body: JSON.stringify({
          currentPassword,
          newPassword,
          revokeOtherSessions: true,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      });

    let res = await call(origin);
    let text = await res.text();
    if (res.status === 403 && text.includes("INVALID_ORIGIN") && origin.startsWith("http://")) {
      res = await call(origin.replace(/^http:\/\//, "https://"));
      text = await res.text();
    }

    if (!res.ok) {
      let message = `Could not change password (HTTP ${res.status}).`;
      try {
        const parsed = JSON.parse(text);
        message = parsed?.message || parsed?.error || message;
      } catch {
        // Keep fallback
      }
      return NextResponse.json({ error: message }, { status: res.status });
    }

    const nextToken =
      res.headers.get("set-auth-token")?.trim() ||
      (() => {
        try {
          const parsed = JSON.parse(text);
          return typeof parsed?.token === "string" ? parsed.token.trim() : "";
        } catch {
          return "";
        }
      })();

    const response = NextResponse.json({ ok: true });
    if (nextToken) {
      response.cookies.set(AUTH_COOKIE_NAME, nextToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to change password." },
      { status: 502 }
    );
  }
}
