import { NextResponse } from "next/server";
import { BACKEND_BASE_URL } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    return new NextResponse(text || JSON.stringify({ ok: res.ok }), {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Backend unreachable" },
      { status: 503 }
    );
  }
}
