import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/invoices/delete-rejected`, {
      method: "POST",
      headers: getBackendHeaders(token, { Accept: "application/json" }),
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    });
    const text = await res.text();
    return new NextResponse(text || "{}", {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete rejected vouchers" },
      { status: 502 }
    );
  }
}
