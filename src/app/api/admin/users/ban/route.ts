import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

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
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const userId = String(body?.userId || "").trim();
    const banned = Boolean(body?.banned);
    if (!userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }

    const path = banned ? "/api/auth/admin/ban-user" : "/api/auth/admin/unban-user";
    const origin = defaultBackendOrigin();
    const call = (o: string) =>
      fetch(`${BACKEND_BASE_URL}${path}`, {
        method: "POST",
        headers: getBackendHeaders(token, {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: o,
        }),
        body: JSON.stringify({ userId }),
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      });

    let res = await call(origin);
    let text = await res.text();
    if (res.status === 403 && text.includes("INVALID_ORIGIN") && origin.startsWith("http://")) {
      res = await call(origin.replace(/^http:\/\//, "https://"));
      text = await res.text();
    }
    return new NextResponse(text || "{}", {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update account status" },
      { status: 502 }
    );
  }
}
