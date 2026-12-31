import { NextRequest, NextResponse } from "next/server";
import { BACKEND_BASE_URL, getBackendHeaders, getTokenFromRequest } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const bodyText = await req.text();
    const res = await fetch(`${BACKEND_BASE_URL}/invoices/commit`, {
      method: "POST",
      headers: getBackendHeaders(token, {
        "Content-Type": "application/json",
        Accept: "application/json",
      }),
      body: bodyText,
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Commit request failed" },
      { status: 502 }
    );
  }
}
