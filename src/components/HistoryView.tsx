"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ServerInvoice,
  extractInvoiceDisplayLabel,
  extractInvoiceLedgerSummary,
  formatDateDisplay,
  formatRupeesFromValue,
  monthDisplayLabel,
  monthKeyForInvoice,
} from "@/lib/types";
import { exportInvoicesToPdf } from "@/lib/pdfExport";

type FilterKey = "all" | "synced" | "draft" | "failed" | "accepted" | "not_accepted";

const FILTER_LABELS: Record<FilterKey, string> = {
  all: "All",
  synced: "Synced",
  draft: "Draft",
  failed: "Failed",
  accepted: "Accepted",
  not_accepted: "Not Accepted",
};

export function HistoryView({
  invoices,
  loading,
  deletingRejected,
  employeeLabel,
  onRefresh,
  onSetAccepted,
  onDeleteRejectedFromTally,
  onOpenInvoice,
}: {
  invoices: ServerInvoice[];
  loading: boolean;
  deletingRejected: boolean;
  employeeLabel: string;
  onRefresh: () => void;
  onSetAccepted: (invoiceId: string, isAccepted: boolean) => void;
  onDeleteRejectedFromTally: () => void;
  onOpenInvoice: (invoiceId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [showExportModal, setShowExportModal] = useState(false);
  const [showDeleteRejectedConfirm, setShowDeleteRejectedConfirm] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const rejectedSyncedCount = useMemo(
    () =>
      invoices.filter(
        (inv) => !inv.isAccepted && (inv.syncStatus || "").toLowerCase() === "synced"
      ).length,
    [invoices]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      const syncRaw = (inv.syncStatus || "draft").toLowerCase();
      const accepted = inv.isAccepted === true;

      const matchFilter =
        filter === "all"
          ? true
          : filter === "synced"
          ? syncRaw === "synced"
          : filter === "draft"
          ? syncRaw === "draft"
          : filter === "failed"
          ? syncRaw === "failed"
          : filter === "accepted"
          ? accepted
          : !accepted;

      const haystack = [
        inv.invoiceNo,
        extractInvoiceDisplayLabel(inv),
        inv.billMonth,
        inv.voucherType,
        inv.syncError,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchFilter && (!q || haystack.includes(q));
    });
  }, [invoices, search, filter]);

  const filteredMonths = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((inv) => {
      const k = monthKeyForInvoice(inv);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const activeFilterLabel = FILTER_LABELS[filter];

  function handleExportPdf() {
    const list = selectedMonth
      ? filtered.filter((inv) => monthKeyForInvoice(inv) === selectedMonth)
      : filtered;
    exportInvoicesToPdf(list, selectedMonth, employeeLabel, activeFilterLabel);
    setShowExportModal(false);
  }

  const syncedCount = useMemo(
    () => invoices.filter((inv) => (inv.syncStatus || "").toLowerCase() === "synced").length,
    [invoices]
  );
  const acceptedCount = useMemo(
    () => invoices.filter((inv) => inv.isAccepted === true).length,
    [invoices]
  );
  const notAcceptedCount = useMemo(
    () => invoices.filter((inv) => !inv.isAccepted).length,
    [invoices]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Submission History</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Review bills, approve or reject entries, view originals, and export filtered monthly PDFs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rejectedSyncedCount > 0 && (
            <button
              onClick={() => setShowDeleteRejectedConfirm(true)}
              disabled={deletingRejected}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition"
            >
              {deletingRejected ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Delete Rejected from Tally ({rejectedSyncedCount})
            </button>
          )}
          <button
            onClick={() => {
              setSelectedMonth(filteredMonths[0]?.[0] ?? null);
              setShowExportModal(true);
            }}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-deep to-brand-bright hover:brightness-110 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
          >
            <FileDown className="h-4 w-4" />
            {filter === "all" ? "Export Monthly PDF" : `Export ${activeFilterLabel} PDF (${filtered.length})`}
          </button>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Total Bills" value={invoices.length} accent="text-brand-deep" bg="bg-blue-50" border="border-blue-100" icon={<FileText className="h-5 w-5 text-brand-deep" />} />
        <KpiCard label="Synced" value={syncedCount} accent="text-emerald-700" bg="bg-emerald-50" border="border-emerald-100" icon={<CheckCircle2 className="h-5 w-5 text-emerald-700" />} />
        <KpiCard label="Accepted" value={acceptedCount} accent="text-emerald-600" bg="bg-emerald-50/70" border="border-emerald-100" icon={<Check className="h-5 w-5 text-emerald-600" />} />
        <KpiCard label="Not Accepted" value={notAcceptedCount} accent="text-amber-700" bg="bg-amber-50" border="border-amber-100" icon={<AlertTriangle className="h-5 w-5 text-amber-700" />} />
      </div>

      {/* Search + Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, invoice no., voucher type, or month..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm outline-none focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", `All (${invoices.length})`],
              ["synced", "Synced"],
              ["draft", "Draft"],
              ["failed", "Failed"],
              ["accepted", "Accepted"],
              ["not_accepted", "Not Accepted"],
            ] as Array<[FilterKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold border transition ${
                filter === key
                  ? "bg-brand-deep text-white border-brand-deep"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading && invoices.length === 0 ? (
          <div className="flex items-center justify-center py-20 gap-2 text-slate-500 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-brand-bright" />
            Loading invoices...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-sm text-slate-500">
            {invoices.length === 0
              ? "No invoices found on the backend yet. Upload a bill to get started."
              : "No invoices match your search or filter."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="text-left px-4 py-3">Company / Invoice</th>
                  <th className="text-left px-4 py-3">Voucher</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-center px-4 py-3">Approve</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => {
                  const syncRaw = (inv.syncStatus || "draft").toLowerCase();
                  const isFailed = syncRaw === "failed";
                  const accepted = inv.isAccepted === true;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {extractInvoiceDisplayLabel(inv)}
                        </p>
                        <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span>{inv.invoiceNo ? `#${inv.invoiceNo}` : inv.id.slice(0, 8)}</span>
                          {inv.isOptional && (
                            <span className="inline-flex rounded-full bg-purple-50 text-purple-700 px-1.5 py-0.5 text-[10px] font-bold">
                              Proforma
                            </span>
                          )}
                          {inv.reverseCharge && (
                            <span className="inline-flex rounded-full bg-amber-50 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold">
                              RCM
                            </span>
                          )}
                        </p>
                        {extractInvoiceLedgerSummary(inv) && (
                          <p className="text-[11px] text-slate-400 truncate max-w-xs">
                            Ledgers: {extractInvoiceLedgerSummary(inv)}
                          </p>
                        )}
                        {isFailed && inv.syncError && (
                          <p className="text-[11px] text-red-600 mt-0.5 max-w-xs truncate" title={inv.syncError}>
                            {inv.syncError}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{inv.voucherType || "Purchase"}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateDisplay(inv.invoiceDate || inv.billMonth)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatRupeesFromValue(inv.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              accepted
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {accepted ? "Accepted" : "Not Accepted"}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isFailed
                                ? "bg-red-100 text-red-700"
                                : syncRaw === "synced"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {syncRaw === "failed"
                              ? "Failed"
                              : syncRaw === "synced"
                              ? "Synced"
                              : "Draft"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            title="Accept (PATCH /invoices/:id { isAccepted: true })"
                            onClick={() => onSetAccepted(inv.id, true)}
                            className={`h-8 w-8 rounded-full border flex items-center justify-center transition ${
                              accepted
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "bg-white border-emerald-400 text-emerald-600 hover:bg-emerald-50"
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            title="Reject / Not Accepted (PATCH /invoices/:id { isAccepted: false })"
                            onClick={() => onSetAccepted(inv.id, false)}
                            className={`h-8 w-8 rounded-full border flex items-center justify-center transition ${
                              !accepted
                                ? "bg-amber-600 border-amber-600 text-white"
                                : "bg-white border-amber-400 text-amber-600 hover:bg-amber-50"
                            }`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onOpenInvoice(inv.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-brand-deep hover:bg-brand-soft transition"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <a
                            href={`/api/invoices/${encodeURIComponent(inv.id)}/file?download=1`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Bill
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Delete Rejected from Tally */}
      {showDeleteRejectedConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
            <h3 className="font-bold text-lg text-slate-900">
              Delete Rejected Vouchers from TallyPrime?
            </h3>
            <p className="text-sm text-slate-600">
              This will delete <strong>{rejectedSyncedCount}</strong> synced bill(s) marked{" "}
              <strong>Not Accepted</strong> from TallyPrime. Their rows will remain in PostgreSQL
              marked <strong>Failed</strong> so they are not re-uploaded automatically.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteRejectedConfirm(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowDeleteRejectedConfirm(false);
                  onDeleteRejectedFromTally();
                }}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-5 py-2 text-sm font-semibold"
              >
                Delete from Tally
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Month-wise PDF Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-900">Export History as PDF</h3>
              <button onClick={() => setShowExportModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {filter === "all"
                ? "Choose a month to download all matching entries in a landscape A4 PDF report:"
                : `Exporting only ${activeFilterLabel} bills (${filtered.length} matching). Choose a month:`}
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              <button
                onClick={() => setSelectedMonth(null)}
                className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                  selectedMonth === null
                    ? "bg-brand-soft border-brand-bright text-brand-deep"
                    : "bg-slate-50 border-slate-200 text-slate-700"
                }`}
              >
                All Months ({filtered.length} {filtered.length === 1 ? "entry" : "entries"})
              </button>
              {filteredMonths.map(([key, count]) => (
                <button
                  key={key}
                  onClick={() => setSelectedMonth(key)}
                  className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                    selectedMonth === key
                      ? "bg-brand-soft border-brand-bright text-brand-deep"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  {monthDisplayLabel(key)} ({count} {count === 1 ? "entry" : "entries"})
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowExportModal(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleExportPdf}
                className="rounded-xl bg-brand-deep hover:bg-brand-dark text-white px-5 py-2 text-sm font-semibold"
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
  bg,
  border,
  icon,
}: {
  label: string;
  value: number;
  accent: string;
  bg: string;
  border: string;
  icon: React.ReactNode;
}) {
  return (
    <div className={`rounded-2xl border ${border} bg-white p-4 shadow-sm flex items-center justify-between`}>
      <div>
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className={`text-2xl font-extrabold mt-0.5 tabular-nums ${accent}`}>{value}</p>
      </div>
      <div className={`h-11 w-11 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
        {icon}
      </div>
    </div>
  );
}
