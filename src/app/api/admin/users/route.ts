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

async function postBetterAuthAdmin(path: string, token: string, payload: Record<string, unknown>) {
  const origin = defaultBackendOrigin();
  const call = (o: string) =>
    fetch(`${BACKEND_BASE_URL}${path}`, {
      method: "POST",
      headers: getBackendHeaders(token, {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: o,
      }),
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });

  let res = await call(origin);
  let text = await res.text();
  if (res.status === 403 && text.includes("INVALID_ORIGIN") && origin.startsWith("http://")) {
    res = await call(origin.replace(/^http:\/\//, "https://"));
    text = await res.text();
  }
  return { res, text };
}

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/auth/admin/list-users?limit=100`, {
      headers: getBackendHeaders(token, { Accept: "application/json" }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    const text = await res.text();
    return new NextResponse(text || "{}", {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load users" },
      { status: 502 }
    );
  }
}

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const rawRole = String(body?.role || "employee").trim().toLowerCase();
    const role = ["admin", "accountant", "employee"].includes(rawRole) ? rawRole : "employee";

    if (name.length < 2 || !email || password.length < 8) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 8 characters) are required." },
        { status: 400 }
      );
    }

    const { res, text } = await postBetterAuthAdmin("/api/auth/admin/create-user", token, {
      name,
      email,
      password,
      role,
    });
    return new NextResponse(text || "{}", {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user" },
      { status: 502 }
    );
  }
}
