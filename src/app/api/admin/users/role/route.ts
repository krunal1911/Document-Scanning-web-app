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
    const role = String(body?.role || "").trim().toLowerCase();
    if (!userId || !["admin", "accountant", "employee"].includes(role)) {
      return NextResponse.json({ error: "Valid userId and role are required." }, { status: 400 });
    }

    const origin = defaultBackendOrigin();
    const call = (o: string) =>
      fetch(`${BACKEND_BASE_URL}/api/auth/admin/set-role`, {
        method: "POST",
        headers: getBackendHeaders(token, {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: o,
        }),
        body: JSON.stringify({ userId, role }),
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
      { error: err instanceof Error ? err.message : "Failed to update role" },
      { status: 502 }
    );
  }
}
