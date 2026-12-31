import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const url = new URL(req.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 100), 1), 100);
    const offset = Math.max(Number(url.searchParams.get("offset") || 0), 0);
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    for (const key of ["syncStatus", "isAccepted", "companyId", "utilityAccountId", "billMonth"]) {
      const v = url.searchParams.get(key);
      if (v) params.set(key, v);
    }
    const res = await fetch(`${BACKEND_BASE_URL}/invoices?${params.toString()}`, {
      headers: getBackendHeaders(token, { Accept: "application/json" }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load invoices" },
      { status: 502 }
    );
  }
}
