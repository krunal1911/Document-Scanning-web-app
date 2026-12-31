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
  const download = new URL(req.url).searchParams.get("download") === "1";

  try {
    const res = await fetch(`${BACKEND_BASE_URL}/invoices/${encodeURIComponent(id)}/file`, {
      headers: getBackendHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: res.status === 404 ? "File not found" : `Failed (HTTP ${res.status})` },
        { status: res.status }
      );
    }
    const contentType = res.headers.get("content-type") || "application/octet-stream";
    const ext = contentType.includes("pdf")
      ? "pdf"
      : contentType.includes("png")
      ? "png"
      : contentType.includes("webp")
      ? "webp"
      : "jpg";
    const bytes = await res.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="bill_${id.slice(0, 8)}.${ext}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch file" },
      { status: 502 }
    );
  }
}
