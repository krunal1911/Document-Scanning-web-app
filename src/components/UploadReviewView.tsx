"use client";

import React, { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CloudUpload, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import {
  EditableLedgerLine,
  EnvelopeEdits,
  ExtractBatchResponse,
  ExtractedBillItem,
  GST_REGISTRATION_TYPES,
  INDIAN_STATES,
  VOUCHER_TYPES,
  applyEnvelopeEdits,
  formatRupeesFromValue,
  paiseToRupeesString,
  rupeesStringToPaise,
  sumLedgerRupeesToPaise,
} from "@/lib/types";
import { EmployeeSubmissionItem } from "@/lib/employeeHistory";

function editsFromBill(item: ExtractedBillItem): EnvelopeEdits {
  const d = item.data || {};
  const comp = d.company || {};
  const inv = d.invoice || {};
  const paise = inv.totalAmount;
  const matchedCompLedger = item.matches?.company?.tallyLedgerName;
  const rawLedgers = Array.isArray(inv.ledgerEntries) ? inv.ledgerEntries : [];
  const ledgerEntries: EditableLedgerLine[] = rawLedgers.map((l: any) => ({
    ledgerName: l?.ledgerName || "",
    amountRupees: l?.amount != null ? paiseToRupeesString(Number(l.amount)) : "",
    costCentre: l?.costCentre || "",
    hsnSac: l?.hsnSac || "",
    gstRatePercent: l?.gstRatePercent || "",
  }));

  return {
    companyName: comp.name || "",
    gstin: comp.gstin || "",
    pan: comp.pan || "",
    gstRegistrationType: comp.gstRegistrationType || "",
    state: comp.state || "",
    address: comp.address || "",
    phone: comp.phone || "",
    email: comp.email || "",
    creditPeriod: comp.creditPeriod || "",
    tallyLedgerName: matchedCompLedger || comp.name || "",
    voucherType: inv.voucherType || item.voucherType || "Purchase",
    invoiceNo: inv.invoiceNo || "",
    billMonth: inv.billMonth || "",
    invoiceDate: inv.invoiceDate || "",
    dueDate: inv.dueDate || "",
    paymentTerms: inv.paymentTerms || "",
    placeOfSupply: inv.placeOfSupply || "",
    isOptional: Boolean(inv.isOptional),
    reverseCharge: Boolean(inv.reverseCharge),
    amountRupees: paise != null ? paiseToRupeesString(Number(paise)) : "",
    narration: inv.narration || "",
    ledgerEntries:
      ledgerEntries.length > 0
        ? ledgerEntries
        : [
            {
              ledgerName: inv.voucherType === "Sales" ? "Sales GST" : "Purchase GST",
              amountRupees: paise != null ? paiseToRupeesString(Number(paise)) : "",
              costCentre: "",
              hsnSac: "",
              gstRatePercent: "",
            },
          ],
  };
}

export function UploadReviewView({
  onCommitted,
}: {
  onCommitted: (
    count: number,
    committedItems: EmployeeSubmissionItem[],
    sourceFile: File | null
  ) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [batch, setBatch] = useState<ExtractBatchResponse | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [editsByIdx, setEditsByIdx] = useState<Record<number, EnvelopeEdits>>({});

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setBatch(null);
    setEditsByIdx({});
    setSelectedIdx(0);
    setError(null);
    setSuccessMsg(null);
  }

  async function handleFilePicked(file: File) {
    setError(null);
    setSuccessMsg(null);
    if (file.size > 50 * 1024 * 1024) {
      setError("File exceeds the 50 MB limit.");
      return;
    }
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (file.type && !allowed.includes(file.type)) {
      setError("Upload a JPG, PNG, WEBP image or PDF bill.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setBatch(null);
    setEditsByIdx({});
    setSelectedIdx(0);

    setIsExtracting(true);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch("/api/invoices/extract", { method: "POST", body: fd });
      const text = await res.text();
      if (!res.ok) {
        let msg = `Extraction failed (HTTP ${res.status})`;
        try {
          const j = JSON.parse(text);
          msg = j.error || j.message || msg;
        } catch {
          if (text) msg = text.slice(0, 260);
        }
        setError(msg);
        return;
      }
      const parsed = JSON.parse(text) as {
        draftToken: string;
        totalPages?: number;
        nonBillPages?: number[];
        warnings?: string[];
        bills?: Array<Omit<ExtractedBillItem, "includeInCommit">>;
      };
      const rawBills = parsed.bills || [];
      if (rawBills.length === 0) {
        setError("No recognizable bills found in this file.");
        return;
      }
      const bills: ExtractedBillItem[] = rawBills.map((b) => ({
        ...b,
        includeInCommit: !b.duplicate,
      }));
      const nextBatch: ExtractBatchResponse = {
        draftToken: parsed.draftToken,
        totalPages: parsed.totalPages || 1,
        nonBillPages: parsed.nonBillPages || [],
        warnings: parsed.warnings || [],
        bills,
      };
      const initialEdits: Record<number, EnvelopeEdits> = {};
      bills.forEach((b, idx) => {
        initialEdits[idx] = editsFromBill(b);
      });
      setBatch(nextBatch);
      setEditsByIdx(initialEdits);
      setSelectedIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach server.");
    } finally {
      setIsExtracting(false);
    }
  }

  const activeBill = batch?.bills[selectedIdx] || null;
  const activeEdits = editsByIdx[selectedIdx] || (activeBill ? editsFromBill(activeBill) : null);

  const selectedBillsCount = useMemo(
    () => (batch ? batch.bills.filter((b) => b.includeInCommit).length : 0),
    [batch]
  );

  const activeLedgerBalance = useMemo(() => {
    if (!activeEdits) return { totalPaise: 0, ledgerPaise: 0, diffPaise: 0, balanced: true };
    const totalPaise = rupeesStringToPaise(activeEdits.amountRupees) ?? 0;
    const ledgerPaise = sumLedgerRupeesToPaise(
      activeEdits.ledgerEntries.filter((l) => l.ledgerName.trim() !== "")
    );
    const diffPaise = ledgerPaise - totalPaise;
    return { totalPaise, ledgerPaise, diffPaise, balanced: diffPaise === 0 };
  }, [activeEdits]);

  function updateField<K extends keyof EnvelopeEdits>(key: K, value: EnvelopeEdits[K]) {
    if (!activeEdits) return;
    setEditsByIdx((prev) => ({
      ...prev,
      [selectedIdx]: { ...activeEdits, [key]: value },
    }));
  }

  function updateLedgerLine(idx: number, patch: Partial<EditableLedgerLine>) {
    if (!activeEdits) return;
    const next = activeEdits.ledgerEntries.map((l, i) => (i === idx ? { ...l, ...patch } : l));
    updateField("ledgerEntries", next);
  }

  function addLedgerLine() {
    if (!activeEdits) return;
    const diff = -activeLedgerBalance.diffPaise;
    updateField("ledgerEntries", [
      ...activeEdits.ledgerEntries,
      {
        ledgerName: diff !== 0 ? "Round Off" : "",
        amountRupees: diff !== 0 ? paiseToRupeesString(diff) : "",
        costCentre: "",
        hsnSac: "",
        gstRatePercent: "",
      },
    ]);
  }

  function removeLedgerLine(idx: number) {
    if (!activeEdits || activeEdits.ledgerEntries.length <= 1) return;
    updateField(
      "ledgerEntries",
      activeEdits.ledgerEntries.filter((_, i) => i !== idx)
    );
  }

  function toggleInclude(idx: number) {
    if (!batch) return;
    setBatch({
      ...batch,
      bills: batch.bills.map((b, i) =>
        i === idx ? { ...b, includeInCommit: !b.includeInCommit } : b
      ),
    });
  }

  async function handleCommit() {
    if (!batch || selectedBillsCount === 0) {
      setError("Select at least one bill to submit.");
      return;
    }

    // Client-side double-entry check matching backend `422 unbalanced_ledger_entries`
    const included = batch.bills
      .map((bill, idx) => ({ bill, idx }))
      .filter(({ bill }) => bill.includeInCommit);

    for (const { bill, idx } of included) {
      const ed = editsByIdx[idx] || editsFromBill(bill);
      const totalP = rupeesStringToPaise(ed.amountRupees) ?? 0;
      const ledgerP = sumLedgerRupeesToPaise(
        ed.ledgerEntries.filter((l) => l.ledgerName.trim() !== "")
      );
      if (ledgerP !== totalP) {
        setSelectedIdx(idx);
        setError(
          `Bill ${idx + 1} ledger lines (₹${paiseToRupeesString(ledgerP)}) must equal Total Amount (₹${paiseToRupeesString(totalP)}).`
        );
        return;
      }
    }

    setError(null);
    setSuccessMsg(null);
    setIsCommitting(true);
    try {
      const items = included.map(({ bill, idx }) => {
        const ed = editsByIdx[idx] || editsFromBill(bill);
        const overrides: Record<string, string> = {};
        if (!bill.matches?.company && ed.tallyLedgerName.trim()) {
          overrides.tallyLedgerName = ed.tallyLedgerName.trim();
        }
        return Object.keys(overrides).length > 0
          ? { data: applyEnvelopeEdits(bill.data, ed), overrides }
          : { data: applyEnvelopeEdits(bill.data, ed) };
      });

      const res = await fetch("/api/invoices/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftToken: batch.draftToken, items }),
      });
      const text = await res.text();
      if (!res.ok) {
        let msg = `Commit failed (HTTP ${res.status})`;
        try {
          const j = JSON.parse(text);
          if (j.error === "unbalanced_ledger_entries") {
            msg = `Unbalanced ledger entries for #${j.invoiceNo || ""}: Ledgers ₹${j.ledgerTotal} vs Total ₹${j.totalAmount}.`;
          } else if (Array.isArray(j.issues) && j.issues.length > 0) {
            msg = j.issues
              .map((it: any) => `${(it.path || []).join(".")}: ${it.message}`)
              .join(" • ");
          } else {
            msg =
              j.error === "duplicate_invoice" && j.invoiceNo
                ? `Duplicate invoice (#${j.invoiceNo}) already exists.`
                : j.error || j.message || msg;
          }
        } catch {
          if (text) msg = text.slice(0, 260);
        }
        setError(msg);
        return;
      }
      const parsed = JSON.parse(text) as { invoices?: Array<any> };
      const returnedInvoices = Array.isArray(parsed.invoices) ? parsed.invoices : [];
      const count = returnedInvoices.length || items.length;
      const now = Date.now();
      const fileType: "pdf" | "image" =
        selectedFile?.type === "application/pdf" ||
        selectedFile?.name.toLowerCase().endsWith(".pdf")
          ? "pdf"
          : "image";
      const includedEdits = included.map(({ bill, idx }) => editsByIdx[idx] || editsFromBill(bill));
      const committedItems: EmployeeSubmissionItem[] = includedEdits.map((ed, i) => {
        const rawEntry = returnedInvoices[i];
        const inv = rawEntry?.invoice ?? rawEntry;
        return {
          id: inv?.id || `local-${now}-${i}`,
          companyName: ed.companyName || inv?.companyName || selectedFile?.name || "Uploaded Bill",
          invoiceNo: inv?.invoiceNo || ed.invoiceNo || null,
          billMonth: inv?.billMonth || ed.billMonth || null,
          invoiceDate: inv?.invoiceDate || ed.invoiceDate || null,
          totalAmount:
            inv?.totalAmount != null ? String(inv.totalAmount) : ed.amountRupees || "0.00",
          voucherType: inv?.voucherType || ed.voucherType || "Purchase",
          syncStatus: inv?.syncStatus || "draft",
          submittedAt: inv?.createdAt ? new Date(inv.createdAt).getTime() : now + i,
          fileName: selectedFile?.name || "bill",
          fileType,
        };
      });
      const fileToCache = selectedFile;
      onCommitted(count, committedItems, fileToCache);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setBatch(null);
      setEditsByIdx({});
      setSelectedIdx(0);
      setSuccessMsg(
        `${count} bill${count === 1 ? "" : "s"} saved! Background TallyPrime sync started.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while committing.");
    } finally {
      setIsCommitting(false);
    }
  }

  const activeItems = Array.isArray(activeBill?.data?.invoice?.items)
    ? activeBill!.data.invoice.items
    : [];
  const activeWarnings = [
    ...(activeBill?.verification?.errors || []),
    ...(activeBill?.warnings || []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Upload &amp; Verify Bill</h2>
          <p className="text-sm text-slate-500">
            Supports 12 voucher types with balanced double-entry ledger lines (up to 50 bills per PDF, max 50 MB).
          </p>
        </div>
        {selectedFile && (
          <button
            onClick={clearFile}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear File
          </button>
        )}
      </div>

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!selectedFile ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFilePicked(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-14 text-center transition ${
            isDragging
              ? "border-brand-bright bg-brand-soft"
              : "border-slate-300 bg-white hover:border-brand-bright hover:bg-slate-50"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFilePicked(f);
              e.target.value = "";
            }}
          />
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-deep to-brand-bright text-white shadow-md">
            <CloudUpload className="h-8 w-8" />
          </div>
          <p className="text-base font-extrabold text-slate-900">
            Drop your bill PDF or image here, or click to browse
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Automatic extraction of company, GST, items, ledger lines, e-Invoice &amp; e-Way Bill
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {["JPG", "PNG", "WEBP", "PDF • Max 50 MB"].map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Left: File Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col min-h-[540px]">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-brand-deep shrink-0" />
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {selectedFile.name}
                </span>
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {(selectedFile.size / 1024).toFixed(0)} KB
              </span>
            </div>
            <div className="flex-1 p-3 bg-slate-100 flex items-center justify-center">
              {selectedFile.type === "application/pdf" ? (
                <iframe
                  src={previewUrl || ""}
                  title="PDF Preview"
                  className="w-full h-full min-h-[500px] rounded-lg bg-white border border-slate-200"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl || ""}
                  alt="Bill Preview"
                  className="max-w-full max-h-[600px] object-contain rounded-lg bg-white shadow-sm"
                />
              )}
            </div>
          </div>

          {/* Right: Universal Invoice & Double-Entry Editor */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
            {isExtracting ? (
              <div className="flex-1 flex flex-col items-center justify-center py-20 text-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-brand-bright" />
                <p className="text-sm font-bold text-slate-900">
                  Reading bill details with AI...
                </p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Single-pass extraction can take 10–90 seconds depending on page count.
                </p>
              </div>
            ) : batch && activeBill && activeEdits ? (
              <div className="space-y-4 flex-1 flex flex-col">
                {batch.bills.length > 1 && (
                  <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-100">
                    {batch.bills.map((b, idx) => (
                      <div
                        key={idx}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          idx === selectedIdx
                            ? "border-brand-deep bg-brand-soft text-brand-deep"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                        onClick={() => setSelectedIdx(idx)}
                      >
                        <input
                          type="checkbox"
                          checked={b.includeInCommit}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleInclude(idx)}
                        />
                        <span>
                          Bill {idx + 1} (p.{b.pages.join(",")})
                        </span>
                        {b.duplicate && (
                          <span className="rounded bg-red-100 text-red-700 px-1.5 py-0.5 text-[10px]">
                            Duplicate
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {activeBill.duplicate && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    Duplicate bill detected
                    {activeBill.duplicate.invoiceNo ? ` (#${activeBill.duplicate.invoiceNo})` : ""}.
                    Auto-unchecked to avoid duplicate entry.
                  </div>
                )}

                {activeWarnings.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 space-y-1">
                    <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Please Review ({activeWarnings.length})
                    </p>
                    <ul className="text-[11.5px] text-amber-800 list-disc pl-4 space-y-0.5">
                      {activeWarnings.slice(0, 6).map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FieldInput
                    label="Counterparty Name *"
                    value={activeEdits.companyName}
                    onChange={(v) => updateField("companyName", v)}
                  />
                  <FieldInput
                    label="Invoice / Bill No. *"
                    value={activeEdits.invoiceNo}
                    onChange={(v) => updateField("invoiceNo", v)}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Voucher Type
                    </label>
                    <select
                      value={activeEdits.voucherType}
                      onChange={(e) => updateField("voucherType", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
                    >
                      {VOUCHER_TYPES.map((vt) => (
                        <option key={vt} value={vt}>
                          {vt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldInput
                    label="Total Amount (₹) *"
                    value={activeEdits.amountRupees}
                    onChange={(v) => updateField("amountRupees", v)}
                  />
                  <FieldInput
                    label="Invoice Date (YYYY-MM-DD)"
                    value={activeEdits.invoiceDate}
                    onChange={(v) => updateField("invoiceDate", v)}
                  />
                  <FieldInput
                    label="Due Date (YYYY-MM-DD)"
                    value={activeEdits.dueDate}
                    onChange={(v) => updateField("dueDate", v)}
                  />
                  <FieldInput
                    label="Bill Month (YYYY-MM-01)"
                    value={activeEdits.billMonth}
                    onChange={(v) => updateField("billMonth", v)}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Place of Supply
                    </label>
                    <select
                      value={activeEdits.placeOfSupply}
                      onChange={(e) => updateField("placeOfSupply", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
                    >
                      <option value="">Select state...</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <FieldInput
                    label="Tally Party Ledger"
                    value={activeEdits.tallyLedgerName}
                    onChange={(v) => updateField("tallyLedgerName", v)}
                    readOnly={Boolean(activeBill.matches?.company)}
                    hint={
                      activeBill.matches?.company
                        ? "Matched existing company in DB (edit in Companies tab)"
                        : "Sent as overrides.tallyLedgerName for new company"
                    }
                  />
                  <FieldInput
                    label="Payment Terms"
                    value={activeEdits.paymentTerms}
                    onChange={(v) => updateField("paymentTerms", v)}
                  />
                  <FieldInput
                    label="GSTIN"
                    value={activeEdits.gstin}
                    onChange={(v) => updateField("gstin", v)}
                  />
                  <FieldInput
                    label="PAN"
                    value={activeEdits.pan}
                    onChange={(v) => updateField("pan", v)}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      GST Registration Type
                    </label>
                    <select
                      value={activeEdits.gstRegistrationType}
                      onChange={(e) => updateField("gstRegistrationType", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
                    >
                      <option value="">Select...</option>
                      {GST_REGISTRATION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Company State (TallyPrime)
                    </label>
                    <select
                      value={activeEdits.state}
                      onChange={(e) => updateField("state", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
                    >
                      <option value="">Select state...</option>
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeEdits.isOptional}
                        onChange={(e) => updateField("isOptional", e.target.checked)}
                      />
                      Optional / Proforma Voucher
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeEdits.reverseCharge}
                        onChange={(e) => updateField("reverseCharge", e.target.checked)}
                      />
                      Reverse Charge (RCM)
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldInput
                      label="Company Address"
                      value={activeEdits.address}
                      onChange={(v) => updateField("address", v)}
                    />
                  </div>
                  <FieldInput
                    label="Phone"
                    value={activeEdits.phone}
                    onChange={(v) => updateField("phone", v)}
                  />
                  <FieldInput
                    label="Email"
                    value={activeEdits.email}
                    onChange={(v) => updateField("email", v)}
                  />
                  <FieldInput
                    label="Credit Period"
                    value={activeEdits.creditPeriod}
                    onChange={(v) => updateField("creditPeriod", v)}
                  />
                  <FieldInput
                    label="Narration"
                    value={activeEdits.narration}
                    onChange={(v) => updateField("narration", v)}
                  />
                </div>

                {/* Editable Tally Ledger Lines + Live Double-Entry Balance Check */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        Tally Ledger Lines ({activeEdits.ledgerEntries.length})
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          activeLedgerBalance.balanced ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {activeLedgerBalance.balanced
                          ? `Balanced: ₹${paiseToRupeesString(activeLedgerBalance.ledgerPaise)}`
                          : `Unbalanced: Ledgers ₹${paiseToRupeesString(activeLedgerBalance.ledgerPaise)} vs Total ₹${paiseToRupeesString(activeLedgerBalance.totalPaise)} (diff ₹${paiseToRupeesString(activeLedgerBalance.diffPaise)})`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addLedgerLine}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-deep hover:bg-brand-soft"
                    >
                      <Plus className="h-3 w-3" />
                      Add Line
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activeEdits.ledgerEntries.map((line, lIdx) => (
                      <div key={lIdx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={line.ledgerName}
                          onChange={(e) => updateLedgerLine(lIdx, { ledgerName: e.target.value })}
                          placeholder="Ledger Name (e.g. Purchase GST)"
                          className="col-span-6 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-brand-bright"
                        />
                        <input
                          type="text"
                          value={line.amountRupees}
                          onChange={(e) => updateLedgerLine(lIdx, { amountRupees: e.target.value })}
                          placeholder="Amount"
                          className="col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-right tabular-nums outline-none focus:border-brand-bright"
                        />
                        <input
                          type="text"
                          value={line.hsnSac}
                          onChange={(e) => updateLedgerLine(lIdx, { hsnSac: e.target.value })}
                          placeholder="HSN/SAC"
                          className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-brand-bright"
                        />
                        <button
                          type="button"
                          onClick={() => removeLedgerLine(lIdx)}
                          disabled={activeEdits.ledgerEntries.length <= 1}
                          className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 disabled:opacity-30"
                          aria-label="Remove ledger line"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Read-only extracted Items preview */}
                {activeItems.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                    <p className="text-xs font-bold text-slate-800">
                      Extracted Line Items ({activeItems.length})
                    </p>
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-[11.5px]">
                      {activeItems.map((it: any, idx: number) => (
                        <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{it.name}</p>
                            <p className="text-slate-500">
                              {[
                                it.hsnSac ? `HSN: ${it.hsnSac}` : null,
                                it.quantity ? `${it.quantity} ${it.unit || ""}` : null,
                                it.gstRatePercent ? `GST ${it.gstRatePercent}%` : null,
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                            </p>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums shrink-0">
                            {formatRupeesFromValue(paiseToRupeesString(Number(it.taxableAmount)))}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 mt-auto border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={clearFile}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isCommitting || selectedBillsCount === 0}
                    onClick={() => void handleCommit()}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-deep hover:bg-brand-dark disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition"
                  >
                    {isCommitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Confirm &amp; Submit ({selectedBillsCount})
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Upload a valid bill to review and submit its details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FieldInput({
  label,
  value,
  onChange,
  readOnly = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  readOnly?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border px-3 py-2 text-sm outline-none ${
          readOnly
            ? "border-slate-200 bg-slate-50 text-slate-600 cursor-not-allowed"
            : "border-slate-300 bg-white focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
        }`}
      />
      {hint && <p className="text-[10.5px] text-slate-400 mt-0.5">{hint}</p>}
    </div>
  );
}
