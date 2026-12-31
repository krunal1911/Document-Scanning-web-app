import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, BACKEND_BASE_URL } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim();
    const password = String(body?.password || "");
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const backendOrigin = (() => {
      try {
        const u = new URL(BACKEND_BASE_URL);
        // Render terminates TLS in front of Hono/Better Auth, so the backend currently sees http://<host>.
        return process.env.BACKEND_AUTH_ORIGIN || `http://${u.host}`;
      } catch {
        return BACKEND_BASE_URL;
      }
    })();

    const doSignIn = (origin: string) =>
      fetch(`${BACKEND_BASE_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: origin,
        },
        body: JSON.stringify({ email, password }),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      });

    let res = await doSignIn(backendOrigin);
    let text = await res.text();

    // Auto-retry with https:// origin if the backend later enables BETTER_AUTH_URL=https://...
    if (res.status === 403 && text.includes("INVALID_ORIGIN") && backendOrigin.startsWith("http://")) {
      res = await doSignIn(backendOrigin.replace(/^http:\/\//, "https://"));
      text = await res.text();
    }
    if (!res.ok) {
      return new NextResponse(text || JSON.stringify({ error: "Invalid credentials" }), {
        status: res.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    const bearerToken =
      res.headers.get("set-auth-token")?.trim() ||
      (() => {
        try {
          const parsed = JSON.parse(text);
          return parsed?.token || parsed?.session?.token || "";
        } catch {
          return "";
        }
      })();

    const response = new NextResponse(text, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

    if (bearerToken) {
      response.cookies.set(AUTH_COOKIE_NAME, bearerToken, {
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
      { error: err instanceof Error ? err.message : "Sign-in failed" },
      { status: 502 }
    );
  }
}
