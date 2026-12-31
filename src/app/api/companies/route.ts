import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const params = new URLSearchParams({ limit: "100", offset: "0" });
    if (q) params.set("q", q);
    const res = await fetch(`${BACKEND_BASE_URL}/companies?${params.toString()}`, {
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
      { error: err instanceof Error ? err.message : "Failed to load companies" },
      { status: 502 }
    );
  }
}
