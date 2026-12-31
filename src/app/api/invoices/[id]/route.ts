import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_BASE_URL,
  getBackendHeaders,
  getTokenFromRequest,
  isValidUuid,
} from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "invalid_invoice_id" }, { status: 400 });
  }
  try {
    const res = await fetch(`${BACKEND_BASE_URL}/invoices/${encodeURIComponent(id)}`, {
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
      { error: err instanceof Error ? err.message : "Failed to fetch invoice" },
      { status: 502 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = getTokenFromRequest(req);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "invalid_invoice_id" }, { status: 400 });
  }
  try {
    const bodyText = await req.text();
    const res = await fetch(`${BACKEND_BASE_URL}/invoices/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: getBackendHeaders(token, {
        "Content-Type": "application/json",
        Accept: "application/json",
      }),
      body: bodyText,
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
      { error: err instanceof Error ? err.message : "Failed to update invoice" },
      { status: 502 }
    );
  }
}
