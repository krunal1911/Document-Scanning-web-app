"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileText, Loader2, X } from "lucide-react";
import {
  ServerInvoice,
  formatDateDisplay,
  formatRupeesFromValue,
} from "@/lib/types";

export function InvoiceDetailModal({
  invoiceId,
  summaryHint = null,
  onClose,
  onDeletedDetected,
}: {
  invoiceId: string;
  summaryHint?: ServerInvoice | null;
  onClose: () => void;
  onDeletedDetected?: (invoiceId: string) => void;
}) {
  const [invoice, setInvoice] = useState<ServerInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setFileError(false);

    fetch(`/api/invoices/${encodeURIComponent(invoiceId)}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 404 || res.status === 410) {
          if (active) {
            setError("This invoice was deleted from the database.");
            onDeletedDetected?.(invoiceId);
          }
          return;
        }
        if (!res.ok) {
          if (active) setError(`Failed to load invoice details (HTTP ${res.status}).`);
          return;
        }
        const json = (await res.json()) as ServerInvoice;
        if (active) setInvoice(json);
      })
      .catch(() => {
        if (active) setError("Network error while loading invoice.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [invoiceId, onDeletedDetected]);

  const isPdf = (invoice?.fileKey || "").toLowerCase().endsWith(".pdf");
  const fileUrl = `/api/invoices/${encodeURIComponent(invoiceId)}/file`;
  const downloadUrl = `/api/invoices/${encodeURIComponent(invoiceId)}/file?download=1`;
  const syncRaw = (invoice?.syncStatus || "draft").toLowerCase();
  const payloadData = invoice?.data || invoice?.billData || {};
  const tables = payloadData.tables || [];
  const notes = payloadData.notes || [];
  const items = invoice?.items || [];
  const ledgerEntries = invoice?.ledgerEntries || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-brand-deep text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-5 w-5 shrink-0" />
            <h3 className="font-bold text-base truncate">
              {invoice?.invoiceNo ? `Invoice #${invoice.invoiceNo}` : `Invoice ${invoiceId.slice(0, 8)}`}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {invoice && (
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white transition"
              >
                <Download className="h-3.5 w-3.5" />
                Download Original Bill
              </a>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/15 transition" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center py-20 gap-3 text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-brand-bright" />
            <span className="text-sm font-medium">Loading bill details from database...</span>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 px-6 text-center">
            <AlertTriangle className="h-10 w-10 text-red-500 mb-3" />
            <p className="text-sm font-semibold text-slate-800">{error}</p>
            <button onClick={onClose} className="mt-5 rounded-xl bg-brand-deep text-white px-5 py-2 text-sm font-semibold">
              Close
            </button>
          </div>
        ) : invoice ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
            {/* Left: Original Document Viewer */}
            <div className="bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-[340px] max-h-[75vh]">
              <div className="px-4 py-2 text-xs font-semibold text-slate-500 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <span>Original Uploaded Document</span>
                <a href={fileUrl} target="_blank" rel="noreferrer" className="text-brand-bright hover:underline">
                  Open in new tab
                </a>
              </div>
              <div className="flex-1 overflow-auto flex items-center justify-center p-3">
                {fileError ? (
                  <p className="text-sm text-slate-500">Original file preview unavailable.</p>
                ) : isPdf ? (
                  <iframe
                    src={fileUrl}
                    title="Bill PDF"
                    className="w-full h-full min-h-[420px] rounded-lg bg-white border border-slate-200"
                    onError={() => setFileError(true)}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={fileUrl}
                    alt="Uploaded Bill"
                    className="max-w-full max-h-[68vh] object-contain rounded-lg shadow-xs bg-white"
                    onError={() => setFileError(true)}
                  />
                )}
              </div>
            </div>

            {/* Right: Tally Voucher Metadata + Ledger Lines + Items + OCR Tables */}
            <div className="overflow-y-auto p-5 space-y-5 max-h-[75vh]">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Total Amount</p>
                  <p className="text-2xl font-bold text-brand-dark">
                    {formatRupeesFromValue(invoice.totalAmount)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold ${
                      syncRaw === "synced"
                        ? "bg-emerald-100 text-emerald-800"
                        : syncRaw === "failed"
                        ? "bg-red-100 text-red-700"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {syncRaw === "synced" && <CheckCircle2 className="h-3 w-3" />}
                    {syncRaw === "failed" && <AlertTriangle className="h-3 w-3" />}
                    Tally: {syncRaw.charAt(0).toUpperCase() + syncRaw.slice(1)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {invoice.isOptional && (
                      <span className="rounded-full bg-purple-100 text-purple-800 px-2.5 py-0.5 text-[10.5px] font-semibold">
                        Proforma
                      </span>
                    )}
                    {invoice.reverseCharge && (
                      <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10.5px] font-semibold">
                        RCM
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                        invoice.isAccepted
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {invoice.isAccepted ? "Accepted" : "Not Accepted"}
                    </span>
                  </div>
                </div>
              </div>

              {invoice.syncError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
                  <strong>Sync Error:</strong> {invoice.syncError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm">
                <InfoCell label="Company" value={invoice.company?.name || summaryHint?.company?.name || "-"} />
                <InfoCell
                  label="Tally Party Ledger"
                  value={
                    invoice.company?.tallyLedgerName ||
                    summaryHint?.company?.tallyLedgerName ||
                    summaryHint?.company?.name ||
                    "-"
                  }
                />
                <InfoCell label="Invoice No." value={invoice.invoiceNo || "-"} />
                <InfoCell label="Voucher Type" value={invoice.voucherType || "Purchase"} />
                <InfoCell label="Bill Month" value={invoice.billMonth || "-"} />
                <InfoCell label="Bill Date" value={formatDateDisplay(invoice.invoiceDate)} />
                <InfoCell label="Due Date" value={formatDateDisplay(invoice.dueDate)} />
                <InfoCell label="Place of Supply" value={invoice.placeOfSupply || "-"} />
                <InfoCell label="Payment Terms" value={invoice.paymentTerms || "-"} />
                <InfoCell label="Tally GUID" value={invoice.tallyVoucherGuid || "-"} />
              </div>

              {invoice.narration && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                  <strong className="text-slate-900">Narration:</strong> {invoice.narration}
                </div>
              )}

              {/* Tally Ledger Entries */}
              {ledgerEntries.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Tally Ledger Entries ({ledgerEntries.length})
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="text-left px-3 py-2">Ledger</th>
                          <th className="text-left px-3 py-2">Cost Centre</th>
                          <th className="text-left px-3 py-2">HSN/GST</th>
                          <th className="text-right px-3 py-2">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ledgerEntries.map((l, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-semibold text-slate-900">{l.ledgerName}</td>
                            <td className="px-3 py-2 text-slate-600">{l.costCentre || "—"}</td>
                            <td className="px-3 py-2 text-slate-600">
                              {[l.hsnSac, l.gstRatePercent ? `${l.gstRatePercent}%` : null]
                                .filter(Boolean)
                                .join(" / ") || "—"}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                              {formatRupeesFromValue(l.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Line Items */}
              {items.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Goods / Service Items ({items.length})
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="text-left px-3 py-2">Item</th>
                          <th className="text-left px-3 py-2">HSN/SAC</th>
                          <th className="text-right px-3 py-2">Qty</th>
                          <th className="text-right px-3 py-2">Taxable</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {it.name}
                              <span className="block text-[10.5px] font-normal text-slate-500">
                                {it.accountingLedgerName}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {[it.hsnSac, it.gstRatePercent ? `${it.gstRatePercent}%` : null]
                                .filter(Boolean)
                                .join(" • ") || "—"}
                            </td>
                            <td className="px-3 py-2 text-right text-slate-700">
                              {it.quantity ? `${it.quantity} ${it.unit || ""}` : "—"}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                              {formatRupeesFromValue(it.taxableAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {(invoice.eInvoice || invoice.eWayBill) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {invoice.eInvoice?.irn && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
                      <p className="font-bold text-slate-600 uppercase">e-Invoice</p>
                      <p className="font-mono text-slate-800 break-all mt-0.5">IRN: {invoice.eInvoice.irn}</p>
                      {invoice.eInvoice.ackNo && <p className="text-slate-600">Ack: {invoice.eInvoice.ackNo}</p>}
                    </div>
                  )}
                  {invoice.eWayBill?.number && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
                      <p className="font-bold text-slate-600 uppercase">e-Way Bill</p>
                      <p className="font-mono text-slate-800 mt-0.5">No: {invoice.eWayBill.number}</p>
                      {invoice.eWayBill.vehicleNo && <p className="text-slate-600">Vehicle: {invoice.eWayBill.vehicleNo}</p>}
                    </div>
                  )}
                </div>
              )}

              {tables.map((table, tIdx) => (
                <div key={tIdx}>
                  {table.title && (
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      {table.title}
                    </h4>
                  )}
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-xs">
                      {table.headers?.length > 0 && (
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            {table.headers.map((h, hIdx) => (
                              <th key={hIdx} className="text-left px-3 py-2 whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-slate-100">
                        {(table.rows || []).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 text-slate-800">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              {notes.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Notes (Original Language)
                  </h4>
                  <ul className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1 text-xs text-slate-700">
                    {notes.map((n, idx) => (
                      <li key={idx}>• {n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className="text-sm font-semibold text-slate-900 truncate" title={value}>
        {value}
      </p>
    </div>
  );
}
