import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const url = new URL(req.url);
    const companyId = url.searchParams.get("companyId") || "";
    const params = new URLSearchParams({ limit: "100", offset: "0" });
    if (companyId) params.set("companyId", companyId);
    const res = await fetch(`${BACKEND_BASE_URL}/utility-accounts?${params.toString()}`, {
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
      { error: err instanceof Error ? err.message : "Failed to load utility accounts" },
      { status: 502 }
    );
  }
}
