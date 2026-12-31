"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Eye,
  FileImage,
  FileText,
  History,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { EmployeeSubmissionItem } from "@/lib/employeeHistory";
import { loadEmployeeBillFile } from "@/lib/employeeBillCache";
import { formatDateDisplay, formatRupeesFromValue } from "@/lib/types";

export function EmployeeHistoryView({
  items,
  userScope,
  watermarkLabel,
  compact = false,
  loading = false,
  onRefresh,
}: {
  items: EmployeeSubmissionItem[];
  userScope: string;
  watermarkLabel: string;
  compact?: boolean;
  loading?: boolean;
  onRefresh?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<EmployeeSubmissionItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.companyName, item.invoiceNo, item.voucherType, item.fileName, item.billMonth]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  const completedCount = useMemo(
    () => items.filter((i) => i.syncStatus.toLowerCase() !== "failed").length,
    [items]
  );
  const failedCount = useMemo(
    () => items.filter((i) => i.syncStatus.toLowerCase() === "failed").length,
    [items]
  );

  const visibleItems = compact ? filtered.slice(0, 5) : filtered;

  return (
    <div className="space-y-4">
      {!compact && (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">My Submission History</h2>
              <p className="text-sm text-slate-500">
                Click any bill to view it securely. Downloading and screenshots are disabled.
              </p>
            </div>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
              <p className="text-2xl font-extrabold text-brand-deep">{items.length}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">Uploaded</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
              <p className="text-2xl font-extrabold text-emerald-700">{completedCount}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">Completed</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
              <p className="text-2xl font-extrabold text-red-600">{failedCount}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">Failed</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search uploaded bill, company, or invoice no..."
                className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm outline-none focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
              />
            </div>
          </div>
        </>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {visibleItems.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <History className="h-9 w-9 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              {items.length === 0 ? "No uploads yet" : "No matching uploads"}
            </p>
            <p className="text-xs text-slate-500">
              {items.length === 0
                ? "Bills you scan or upload will appear here."
                : "Try a different search keyword."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleItems.map((item) => {
              const isFailed = item.syncStatus.toLowerCase() === "failed";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-brand-soft/40 transition cursor-pointer"
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                      item.fileType === "pdf"
                        ? "bg-red-50 text-red-600"
                        : "bg-blue-50 text-blue-600"
                    }`}
                  >
                    {item.fileType === "pdf" ? (
                      <FileText className="h-5 w-5" />
                    ) : (
                      <FileImage className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.companyName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {formatRupeesFromValue(item.totalAmount)} •{" "}
                      {item.invoiceNo
                        ? `#${item.invoiceNo}`
                        : formatDateDisplay(item.invoiceDate || item.billMonth)}
                      {" • "}
                      {new Date(item.submittedAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                      isFailed
                        ? "bg-red-100 text-red-700"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {isFailed ? "Failed" : "Completed"}
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-deep shrink-0">
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedItem && (
        <SecureEmployeeBillModal
          item={selectedItem}
          userScope={userScope}
          watermarkLabel={watermarkLabel}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}

function SecureEmployeeBillModal({
  item,
  userScope,
  watermarkLabel,
  onClose,
}: {
  item: EmployeeSubmissionItem;
  userScope: string;
  watermarkLabel: string;
  onClose: () => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mimeType, setMimeType] = useState<string>("");
  const [zoom, setZoom] = useState(1);
  const [shieldActive, setShieldActive] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);

    async function loadPreview() {
      // 1. Check local IndexedDB cache first (instant for bills uploaded from this browser)
      const cachedBlob = await loadEmployeeBillFile(userScope, item.id);
      if (cachedBlob) {
        if (!active) return;
        createdUrl = URL.createObjectURL(cachedBlob);
        setMimeType(cachedBlob.type || (item.fileType === "pdf" ? "application/pdf" : "image/jpeg"));
        setObjectUrl(createdUrl);
        return;
      }

      // 2. Fallback: try server file route (works automatically if backend enables employee own-bill read)
      const isUuid = /^[0-9a-f-]{36}$/i.test(item.id);
      if (isUuid) {
        try {
          const res = await fetch(`/api/invoices/${encodeURIComponent(item.id)}/file`, {
            cache: "no-store",
          });
          if (res.ok) {
            const serverBlob = await res.blob();
            if (!active) return;
            createdUrl = URL.createObjectURL(serverBlob);
            setMimeType(serverBlob.type || (item.fileType === "pdf" ? "application/pdf" : "image/jpeg"));
            setObjectUrl(createdUrl);
            return;
          }
        } catch {
          // Fall through to summary details view
        }
      }

      if (active) setObjectUrl(null);
    }

    loadPreview().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [userScope, item.id, item.fileType]);

  // Deterrent protections: block Save/Print/PrintScreen keys and blackout on focus loss
  useEffect(() => {
    const triggerShield = (ms = 2200) => {
      setShieldActive(true);
      if (ms > 0) {
        window.setTimeout(() => setShieldActive(false), ms);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        e.key === "PrintScreen" ||
        ((e.ctrlKey || e.metaKey) && (key === "s" || key === "p")) ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          (key === "s" || key === "3" || key === "4" || key === "5"))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield(2500);
        if (e.key === "PrintScreen" && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText("").catch(() => undefined);
        }
      }
    };

    const onBlur = () => {
      window.setTimeout(() => {
        if (document.activeElement?.tagName !== "IFRAME") setShieldActive(true);
      }, 0);
    };
    const onFocus = () => setShieldActive(false);
    const onVisibilityChange = () => setShieldActive(document.hidden);
    const onMouseLeave = () => {
      if (document.activeElement?.tagName !== "IFRAME") setShieldActive(true);
    };
    const onMouseEnter = () => {
      if (document.hasFocus() && !document.hidden) setShieldActive(false);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    document.documentElement.addEventListener("mouseenter", onMouseEnter);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      document.documentElement.removeEventListener("mouseenter", onMouseEnter);
    };
  }, []);

  const isPdf = mimeType === "application/pdf" || item.fileType === "pdf";
  const isFailed = item.syncStatus.toLowerCase() === "failed";

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4 print:hidden select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header — NO Download / Print / Open-in-tab buttons */}
        <div className="px-5 py-3.5 bg-brand-deep text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-bold text-base truncate">{item.companyName}</h3>
            <p className="text-xs text-white/80 truncate">
              {formatRupeesFromValue(item.totalAmount)} •{" "}
              {item.invoiceNo
                ? `#${item.invoiceNo}`
                : formatDateDisplay(item.invoiceDate || item.billMonth)}
              {" • "}
              {item.voucherType}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isFailed ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {isFailed ? "Failed" : "Completed"}
            </span>
            {!isPdf && objectUrl && (
              <div className="hidden sm:flex items-center gap-1 rounded-lg bg-white/15 px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="p-0.5 hover:bg-white/20 rounded"
                  aria-label="Zoom out"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-[11px] font-semibold px-1.5">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="p-0.5 hover:bg-white/20 rounded"
                  aria-label="Zoom in"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/15 transition"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* View-only notice strip */}
        <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-[11.5px] font-medium text-amber-800 shrink-0">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>
            View Only — Downloading, printing, and screenshots are restricted on Employee accounts.
          </span>
        </div>

        {/* Protected preview body */}
        <div className="relative flex-1 min-h-[420px] bg-slate-100 overflow-auto flex items-center justify-center p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-brand-bright" />
              Loading bill preview...
            </div>
          ) : !objectUrl ? (
            <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                    item.fileType === "pdf"
                      ? "bg-red-50 text-red-600"
                      : "bg-blue-50 text-blue-600"
                  }`}
                >
                  {item.fileType === "pdf" ? (
                    <FileText className="h-5 w-5" />
                  ) : (
                    <FileImage className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{item.companyName}</p>
                  <p className="text-xs text-slate-500 truncate">{item.fileName}</p>
                </div>
              </div>
              <div className="p-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <SummaryField label="Amount" value={formatRupeesFromValue(item.totalAmount)} highlight />
                <SummaryField label="Status" value={isFailed ? "Failed" : "Completed"} />
                <SummaryField label="Invoice No." value={item.invoiceNo || "—"} />
                <SummaryField label="Voucher Type" value={item.voucherType || "Purchase"} />
                <SummaryField
                  label="Bill Date"
                  value={formatDateDisplay(item.invoiceDate || item.billMonth)}
                />
                <SummaryField
                  label="Submitted"
                  value={new Date(item.submittedAt).toLocaleDateString("en-IN")}
                />
              </div>
              <div className="px-5 py-3 bg-amber-50 border-t border-amber-200 text-xs text-amber-800">
                <strong>Original bill file unavailable for this older upload.</strong> New bills
                you upload from this browser will open their full image/PDF preview here. To view
                older uploaded files from any device, the backend team needs to allow Employee
                access to <code className="bg-amber-100 px-1 rounded">GET /invoices/:id/file</code>{" "}
                for their own bills.
              </div>
            </div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              {isPdf ? (
                <div className="relative w-full h-[65vh] rounded-xl overflow-hidden bg-white border border-slate-200">
                  <iframe
                    src={`${objectUrl}#toolbar=0&navpanes=0&view=FitH`}
                    title="Protected Bill Preview"
                    className={`w-full h-full border-0 transition duration-150 ${
                      shieldActive ? "blur-2xl opacity-10" : ""
                    }`}
                  />
                  {/* Covers the top PDF viewer toolbar so download/print buttons cannot be clicked */}
                  <div
                    className="absolute top-0 left-0 right-0 h-14 bg-white/0"
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={objectUrl}
                  alt="Protected Bill Preview"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                  className={`max-w-full max-h-[65vh] object-contain rounded-lg bg-white shadow-sm pointer-events-none select-none transition duration-150 ${
                    shieldActive ? "blur-2xl opacity-10" : ""
                  }`}
                />
              )}

              {/* Translucent diagonal watermark (non-blocking) */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center">
                <div className="-rotate-[24deg] grid grid-cols-2 gap-14 opacity-15">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-900 whitespace-nowrap"
                    >
                      VIEW ONLY • {watermarkLabel}
                    </span>
                  ))}
                </div>
              </div>

              {/* Active capture/focus-loss blackout shield */}
              {shieldActive && (
                <div className="absolute inset-0 bg-black flex flex-col items-center justify-center text-white gap-2 rounded-xl z-20 p-6 text-center">
                  <ShieldAlert className="h-9 w-9 text-amber-400" />
                  <p className="text-sm font-bold">Protected View Blocked</p>
                  <p className="text-xs text-slate-300 max-w-xs">
                    Screenshots and screen capture are restricted. Keep this window focused to view
                    the bill.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer — Close only */}
        <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-brand-deep hover:bg-brand-dark text-white px-5 py-2 text-sm font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function SummaryField({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p
        className={`mt-0.5 truncate ${
          highlight
            ? "text-base font-extrabold text-brand-deep"
            : "text-sm font-semibold text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
