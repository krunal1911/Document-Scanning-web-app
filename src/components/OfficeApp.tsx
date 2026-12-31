"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  Eye,
  EyeOff,
  FileUp,
  History,
  KeyRound,
  Loader2,
  LogOut,
  UserPlus,
  X,
} from "lucide-react";
import {
  AuthUser,
  ServerInvoice,
  UserRole,
  extractInvoiceDisplayLabel,
  formatRupeesFromValue,
} from "@/lib/types";
import { SignInView } from "./SignInView";
import { UploadReviewView } from "./UploadReviewView";
import { HistoryView } from "./HistoryView";
import { CompaniesView } from "./CompaniesView";
import { InvoiceDetailModal } from "./InvoiceDetailModal";
import { EmployeeHistoryView } from "./EmployeeHistoryView";
import { EmployeesView } from "./EmployeesView";
import {
  EmployeeSubmissionItem,
  appendEmployeeHistory,
  loadEmployeeHistory,
  saveEmployeeHistory,
} from "@/lib/employeeHistory";
import { saveEmployeeBillFile } from "@/lib/employeeBillCache";

type NavTab = "upload" | "history" | "companies" | "employees";

interface AdminRejectionNotification {
  id: string;
  invoiceId: string;
  title: string;
  message: string;
  amount: string;
  timestamp: number;
  isRead: boolean;
}

export function OfficeApp() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [tab, setTab] = useState<NavTab>("history");
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  const [invoices, setInvoices] = useState<ServerInvoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [loadingMyInvoices, setLoadingMyInvoices] = useState(false);
  const [deletingRejected, setDeletingRejected] = useState(false);
  const [inspectedInvoiceId, setInspectedInvoiceId] = useState<string | null>(null);
  const [showNotAcceptedReminder, setShowNotAcceptedReminder] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [employeeHistory, setEmployeeHistory] = useState<EmployeeSubmissionItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = user?.role === "admin";
  const canViewAll = user?.role === "admin" || user?.role === "accountant";

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }

  // Verify existing Better Auth session cookie on load (keeps user logged in across refreshes)
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { user?: Partial<AuthUser> | null };
        const u = data?.user;
        if (!u?.id || !u?.email) return null;
        const roleRaw = String(u.role || "employee").toLowerCase();
        const role: UserRole =
          roleRaw === "admin" || roleRaw === "accountant" ? roleRaw : "employee";
        return {
          id: u.id,
          name: u.name || u.email.split("@")[0],
          email: u.email,
          role,
          banned: u.banned,
        } satisfies AuthUser;
      })
      .then((authedUser) => {
        if (authedUser) {
          setUser(authedUser);
          setTab(authedUser.role === "employee" ? "upload" : "history");
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      setServerOnline(res.ok);
    } catch {
      setServerOnline(false);
    }
  }, []);

  const fetchAllPages = useCallback(
    async <T extends { id?: string }>(basePath: string): Promise<{ unauthorized: boolean; ok: boolean; rows: T[] }> => {
      const pageSize = 100;
      const maxPages = 10;
      const combined: T[] = [];
      const seen = new Set<string>();
      for (let page = 0; page < maxPages; page++) {
        const sep = basePath.includes("?") ? "&" : "?";
        const res = await fetch(`${basePath}${sep}limit=${pageSize}&offset=${page * pageSize}`, {
          cache: "no-store",
        });
        if (res.status === 401) return { unauthorized: true, ok: false, rows: [] };
        if (!res.ok) return { unauthorized: false, ok: combined.length > 0, rows: combined };
        const chunk = (await res.json()) as T[];
        if (!Array.isArray(chunk)) return { unauthorized: false, ok: true, rows: combined };
        for (const row of chunk) {
          if (row?.id) {
            if (!seen.has(row.id)) {
              seen.add(row.id);
              combined.push(row);
            }
          } else {
            combined.push(row);
          }
        }
        if (chunk.length < pageSize) break;
      }
      return { unauthorized: false, ok: true, rows: combined };
    },
    []
  );

  const loadInvoices = useCallback(
    async (triggerReminder = false, silent = false) => {
      if (!canViewAll) return;
      if (!silent) setLoadingInvoices(true);
      try {
        const [invResult, compRes] = await Promise.all([
          fetchAllPages<ServerInvoice>("/api/invoices"),
          fetch("/api/companies?limit=100", { cache: "no-store" }),
        ]);
        if (invResult.unauthorized) {
          setUser(null);
          return;
        }
        if (invResult.ok) {
          const companiesList = compRes.ok ? ((await compRes.json()) as Array<any>) : [];
          const compMap = new Map<string, any>();
          if (Array.isArray(companiesList)) companiesList.forEach((c) => c?.id && compMap.set(c.id, c));

          const enriched = invResult.rows.map((inv) => {
            const c = inv.companyId ? compMap.get(inv.companyId) : null;
            return {
              ...inv,
              company: c
                ? {
                    name: c.name,
                    gstin: c.gstin,
                    tallyLedgerName: c.tallyLedgerName,
                  }
                : inv.company || null,
            } satisfies ServerInvoice;
          });
          setInvoices(enriched);
          if (triggerReminder && user?.role === "admin") {
            setShowNotAcceptedReminder(true);
          }
        } else if (!silent) {
          showToast("Could not refresh history — showing saved data");
        }
      } finally {
        if (!silent) setLoadingInvoices(false);
      }
    },
    [canViewAll, fetchAllPages, user?.role]
  );

  const loadMyInvoices = useCallback(
    async (silent = false) => {
      if (!user || canViewAll) return;
      const scope = user.id || user.email;
      if (!silent) setLoadingMyInvoices(true);
      try {
        const result = await fetchAllPages<ServerInvoice>("/api/invoices/mine");
        if (result.unauthorized) {
          setUser(null);
          return;
        }
        if (!result.ok) {
          if (!silent) showToast("Could not refresh your history");
          return;
        }
        const localItems = loadEmployeeHistory(scope);
        const localById = new Map(localItems.map((it) => [it.id, it]));
        const matchedIds = new Set<string>();
        const remoteMapped: EmployeeSubmissionItem[] = result.rows.map((inv) => {
          const existing = localById.get(inv.id);
          if (existing) matchedIds.add(existing.id);
          const fileKey = String((inv as any).fileKey || "").toLowerCase();
          const isPdf = fileKey.endsWith(".pdf") || existing?.fileType === "pdf";
          const bd = (inv as any).data || (inv as any).billData || {};
          const serverCompName =
            (inv as any).companyName ||
            bd?.company?.name ||
            bd?.provider?.name ||
            bd?.vendor ||
            null;
          const companyName =
            (existing?.companyName && !existing.companyName.startsWith("Invoice ") && !existing.companyName.startsWith("Bill #")
              ? existing.companyName
              : serverCompName) ||
            extractInvoiceDisplayLabel(inv);
          return {
            id: inv.id,
            companyName,
            invoiceNo: inv.invoiceNo || existing?.invoiceNo || null,
            billMonth: inv.billMonth || existing?.billMonth || null,
            invoiceDate: inv.invoiceDate || existing?.invoiceDate || null,
            totalAmount: String(inv.totalAmount ?? existing?.totalAmount ?? "0.00"),
            voucherType: inv.voucherType || existing?.voucherType || "Purchase",
            syncStatus: inv.syncStatus || existing?.syncStatus || "completed",
            submittedAt: inv.createdAt
              ? new Date(inv.createdAt).getTime()
              : existing?.submittedAt || Date.now(),
            fileName: existing?.fileName || (inv.invoiceNo ? `Bill_${inv.invoiceNo}` : `Invoice_${inv.id.slice(0, 8)}`),
            fileType: isPdf ? "pdf" : "image",
          };
        });
        // Keep local entries not yet returned by /invoices/mine (avoid duplicate local-* placeholders matching same invoiceNo)
        const remoteInvNos = new Set(
          remoteMapped.map((r) => r.invoiceNo?.trim().toLowerCase()).filter(Boolean)
        );
        const localOnly = localItems.filter((it) => {
          if (matchedIds.has(it.id)) return false;
          if (it.id.startsWith("local-") && it.invoiceNo && remoteInvNos.has(it.invoiceNo.trim().toLowerCase())) {
            return false;
          }
          return true;
        });
        const merged = [...remoteMapped, ...localOnly]
          .sort((a, b) => b.submittedAt - a.submittedAt)
          .slice(0, 500);
        saveEmployeeHistory(scope, merged);
        setEmployeeHistory(merged);
        if (!silent) showToast(`History synced (${merged.length} item${merged.length === 1 ? "" : "s"})`);
      } catch {
        if (!silent) showToast("Could not refresh your history");
      } finally {
        if (!silent) setLoadingMyInvoices(false);
      }
    },
    [user, canViewAll, fetchAllPages]
  );

  // Silent live auto-sync every 15s + on window focus/visibility so changes reflect across Web & Android
  useEffect(() => {
    if (!user) return;
    const refresh = () => {
      if (document.hidden) return;
      if (canViewAll) void loadInvoices(false, true);
      else void loadMyInvoices(true);
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user, canViewAll, loadInvoices, loadMyInvoices]);

  useEffect(() => {
    if (!user) {
      setEmployeeHistory([]);
      return;
    }
    void checkHealth();
    if (canViewAll) {
      void loadInvoices(true);
    } else {
      setEmployeeHistory(loadEmployeeHistory(user.id || user.email));
      void loadMyInvoices(true);
    }
  }, [user, canViewAll, checkHealth, loadInvoices, loadMyInvoices]);

  // Notifications strictly for ADMIN and strictly for REJECTED (Not Accepted) bills
  const rejectedBills = useMemo(
    () => (isAdmin ? invoices.filter((inv) => !inv.isAccepted) : []),
    [invoices, isAdmin]
  );

  const notifications: AdminRejectionNotification[] = useMemo(() => {
    if (!isAdmin) return [];
    return rejectedBills.map((inv) => ({
      id: `rej-${inv.id}`,
      invoiceId: inv.id,
      title: `Rejected: ${extractInvoiceDisplayLabel(inv)}`,
      message: `${inv.invoiceNo ? `#${inv.invoiceNo} • ` : ""}Marked Not Accepted`,
      amount: formatRupeesFromValue(inv.totalAmount),
      timestamp: inv.createdAt ? new Date(inv.createdAt).getTime() : Date.now(),
      isRead: readNotifIds.has(`rej-${inv.id}`),
    }));
  }, [isAdmin, rejectedBills, readNotifIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  async function handleLogout() {
    setShowLogoutConfirm(false);
    await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => undefined);
    setUser(null);
    setInvoices([]);
    setEmployeeHistory([]);
    setReadNotifIds(new Set());
    setShowNotifPanel(false);
    setInspectedInvoiceId(null);
    setShowNotAcceptedReminder(false);
  }

  async function handleSetAccepted(invoiceId: string, isAccepted: boolean) {
    try {
      const res = await fetch(`/api/invoices/${encodeURIComponent(invoiceId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAccepted }),
      });
      if (!res.ok) {
        showToast(`Could not update bill (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as ServerInvoice;
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? { ...inv, ...updated, isAccepted } : inv))
      );
      showToast(
        isAccepted
          ? "Marked Accepted — syncing with TallyPrime"
          : "Marked Not Accepted — removing synced voucher from TallyPrime"
      );
      void loadInvoices(false, true);
    } catch {
      showToast("Network error while updating approval");
    }
  }

  async function handleDeleteRejectedFromTally() {
    setDeletingRejected(true);
    try {
      const res = await fetch("/api/invoices/delete-rejected", { method: "POST" });
      if (!res.ok) {
        showToast(`Delete rejected failed (HTTP ${res.status})`);
        return;
      }
      const data = (await res.json()) as { deleted: number; failed: number; aborted: boolean };
      showToast(
        `Tally cleanup: ${data.deleted} deleted, ${data.failed} failed${data.aborted ? " (aborted)" : ""}.`
      );
      await loadInvoices(false);
    } catch {
      showToast("Network error while deleting rejected vouchers");
    } finally {
      setDeletingRejected(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#f4f7fc] flex flex-col items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-brand-bright" />
        <p className="font-medium">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        onSignedIn={(signedInUser) => {
          setUser(signedInUser);
          setTab(signedInUser.role === "employee" ? "upload" : "history");
        }}
      />
    );
  }

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const pageTitle =
    tab === "history"
      ? canViewAll
        ? "Submission History"
        : "My History"
      : tab === "upload"
      ? "Upload & Verify Bill"
      : tab === "employees"
      ? "Add & Manage Employees"
      : "Companies & Vendors";

  return (
    <div className="min-h-screen flex bg-[#f4f7fc]">
      {/* Refined Sidebar */}
      <aside className="w-[260px] shrink-0 bg-white border-r border-slate-200/80 flex flex-col shadow-[1px_0_12px_rgba(15,23,42,0.03)]">
        <div className="m-3 rounded-2xl bg-gradient-to-br from-[#072a5c] via-brand-deep to-brand-bright text-white p-4 shadow-md relative overflow-hidden">
          <div className="absolute -top-8 -right-8 h-24 w-24 rounded-full bg-white/10 blur-xl" />
          <div className="relative z-10 flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-white/20 ring-2 ring-white/40 flex items-center justify-center font-extrabold text-sm shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm truncate leading-tight">{user.name}</p>
              <p className="text-[11px] text-blue-100/85 truncate mt-0.5">{user.email}</p>
            </div>
          </div>
          <div className="relative z-10 mt-3.5 flex items-center justify-between">
            <span className="inline-flex items-center rounded-full bg-white text-brand-deep px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              {user.role}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-50/90">
              <span
                className={`h-2 w-2 rounded-full ${
                  serverOnline === true
                    ? "bg-emerald-300 shadow-[0_0_6px_#6ee7b7]"
                    : serverOnline === false
                    ? "bg-red-300"
                    : "bg-amber-200"
                }`}
              />
              {serverOnline === true ? "Online" : serverOnline === false ? "Offline" : "..."}
            </span>
          </div>
        </div>

        <nav className="px-3 py-2 space-y-1 flex-1">
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Workspace
          </p>
          {canViewAll && (
            <NavButton
              active={tab === "history"}
              icon={<History className="h-4 w-4" />}
              label="Submission History"
              onClick={() => setTab("history")}
            />
          )}
          <NavButton
            active={tab === "upload"}
            icon={<FileUp className="h-4 w-4" />}
            label="Upload & Verify Bill"
            onClick={() => setTab("upload")}
          />
          {!canViewAll && (
            <NavButton
              active={tab === "history"}
              icon={<History className="h-4 w-4" />}
              label="My History"
              onClick={() => {
                setTab("history");
                void loadMyInvoices(true);
              }}
            />
          )}
          {canViewAll && (
            <NavButton
              active={tab === "companies"}
              icon={<Building2 className="h-4 w-4" />}
              label="Companies"
              onClick={() => setTab("companies")}
            />
          )}
          {isAdmin && (
            <NavButton
              active={tab === "employees"}
              icon={<UserPlus className="h-4 w-4" />}
              label="Add Employee"
              onClick={() => setTab("employees")}
            />
          )}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-2">
          <button
            onClick={() => setShowChangePassword(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-brand-soft hover:border-brand-bright/40 text-brand-deep font-semibold py-2 text-xs transition"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </button>
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-200/80 bg-red-50/70 hover:bg-red-100/80 text-red-600 font-semibold py-2.5 text-sm transition"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-6 lg:px-8 flex items-center justify-between shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Logo" className="h-8 w-8 rounded-lg object-cover shadow-sm" />
            <h1 className="text-base font-extrabold text-slate-900 tracking-tight">{pageTitle}</h1>
          </div>

          {/* Notification Bell — strictly shown to ADMIN only (rejected bills only) */}
          {isAdmin && (
            <div className="relative">
              <button
                onClick={() => {
                  const opening = !showNotifPanel;
                  setShowNotifPanel(opening);
                  if (opening && unreadCount > 0) {
                    setReadNotifIds((prev) => {
                      const next = new Set(prev);
                      notifications.forEach((n) => next.add(n.id));
                      return next;
                    });
                  }
                }}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-200 text-slate-700 hover:text-amber-700 transition"
                aria-label="Rejected bill notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {showNotifPanel && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      <span className="text-sm font-bold text-slate-900">
                        Rejected Bills ({notifications.length})
                      </span>
                    </div>
                    <button
                      onClick={() => setShowNotifPanel(false)}
                      className="text-slate-400 hover:text-slate-700 p-1"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-500">
                        No rejected bills right now.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setShowNotifPanel(false);
                            setTab("history");
                            setInspectedInvoiceId(n.invoiceId);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-amber-50/50 transition flex items-start gap-3"
                        >
                          <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                            <AlertTriangle className="h-4 w-4 text-amber-700" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900 truncate">{n.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                          </div>
                          <span className="text-xs font-bold text-slate-900 shrink-0 tabular-nums">
                            {n.amount}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </header>

        <main className="flex-1 min-w-0 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {tab === "history" && canViewAll && (
              <HistoryView
                invoices={invoices}
                loading={loadingInvoices}
                deletingRejected={deletingRejected}
                employeeLabel={`${user.name} (${user.role})`}
                onRefresh={() => void loadInvoices(false)}
                onSetAccepted={(id, accepted) => void handleSetAccepted(id, accepted)}
                onDeleteRejectedFromTally={() => void handleDeleteRejectedFromTally()}
                onOpenInvoice={(id) => setInspectedInvoiceId(id)}
              />
            )}
            {tab === "history" && !canViewAll && (
              <EmployeeHistoryView
                items={employeeHistory}
                userScope={user.id || user.email}
                watermarkLabel={`${user.name} (${user.email})`}
                loading={loadingMyInvoices}
                onRefresh={() => void loadMyInvoices(false)}
              />
            )}
            {tab === "upload" && (
              <div className="space-y-6">
                <UploadReviewView
                  onCommitted={(count, committedItems, sourceFile) => {
                    showToast(
                      `${count} bill${count === 1 ? "" : "s"} submitted successfully`
                    );
                    if (canViewAll) {
                      void loadInvoices(false);
                    } else if (user && committedItems.length > 0) {
                      const scope = user.id || user.email;
                      const updated = appendEmployeeHistory(scope, committedItems);
                      setEmployeeHistory(updated);
                      if (sourceFile) {
                        committedItems.forEach((it) => {
                          void saveEmployeeBillFile(scope, it.id, sourceFile);
                        });
                      }
                      void loadMyInvoices(true);
                    }
                  }}
                />
                {!canViewAll && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">Recent Uploads</h3>
                      {employeeHistory.length > 0 && (
                        <button
                          onClick={() => setTab("history")}
                          className="text-xs font-semibold text-brand-bright hover:underline"
                        >
                          View All →
                        </button>
                      )}
                    </div>
                    <EmployeeHistoryView
                      items={employeeHistory}
                      userScope={user.id || user.email}
                      watermarkLabel={`${user.name} (${user.email})`}
                      compact
                    />
                  </div>
                )}
              </div>
            )}
            {tab === "companies" && canViewAll && <CompaniesView />}
            {tab === "employees" && isAdmin && <EmployeesView currentUserId={user.id} />}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs font-semibold shadow-xl border border-white/10">
          {toast}
        </div>
      )}

      {inspectedInvoiceId && (
        <InvoiceDetailModal
          invoiceId={inspectedInvoiceId}
          summaryHint={invoices.find((i) => i.id === inspectedInvoiceId) || null}
          onClose={() => setInspectedInvoiceId(null)}
          onDeletedDetected={(deletedId) => {
            setInvoices((prev) =>
              prev.map((inv) =>
                inv.id === deletedId
                  ? { ...inv, syncStatus: "failed", syncError: "Deleted from database" }
                  : inv
              )
            );
          }}
        />
      )}

      {/* Change Password Modal */}
      {showChangePassword && (
        <ChangePasswordModal
          onClose={() => setShowChangePassword(false)}
          onChanged={() => {
            setShowChangePassword(false);
            showToast("Password changed successfully");
          }}
        />
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-bold text-lg text-slate-900">Log Out</h3>
            <p className="text-sm text-slate-600">Are you sure you want to log out?</p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleLogout()}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-5 py-2 text-sm font-semibold"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Rejected Bills Reminder Popup — ADMIN only */}
      {showNotAcceptedReminder && rejectedBills.length > 0 && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  {rejectedBills.length === 1
                    ? "1 Rejected Bill"
                    : `${rejectedBills.length} Rejected Bills`}
                </h3>
                <p className="text-xs text-slate-500">Marked Not Accepted and pending action</p>
              </div>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {rejectedBills.slice(0, 5).map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5 text-xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {extractInvoiceDisplayLabel(inv)}
                      {inv.invoiceNo ? ` (#${inv.invoiceNo})` : ""}
                    </p>
                  </div>
                  <p className="font-bold text-amber-800 shrink-0 tabular-nums">
                    {formatRupeesFromValue(inv.totalAmount)}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowNotAcceptedReminder(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Dismiss
              </button>
              <button
                onClick={() => {
                  setShowNotAcceptedReminder(false);
                  setTab("history");
                }}
                className="rounded-xl bg-brand-deep hover:bg-brand-dark text-white px-4 py-2 text-sm font-semibold"
              >
                Review in History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition relative ${
        active
          ? "bg-brand-soft text-brand-deep shadow-[inset_3px_0_0_#0b4a99]"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ChangePasswordModal({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  onChanged: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all password fields.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || data?.message || `Could not change password (HTTP ${res.status}).`);
        return;
      }
      onChanged();
    } catch {
      setError("Network error while changing password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand-soft flex items-center justify-center">
              <KeyRound className="h-4 w-4 text-brand-deep" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">Change Password</h3>
              <p className="text-[11px] text-slate-500">
                Other active devices will be signed out.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <PasswordField
          label="Current Password"
          value={currentPassword}
          visible={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          onChange={setCurrentPassword}
          placeholder="Enter current / temporary password"
        />
        <PasswordField
          label="New Password"
          value={newPassword}
          visible={showNew}
          onToggle={() => setShowNew((v) => !v)}
          onChange={setNewPassword}
          placeholder="Minimum 8 characters"
        />
        <PasswordField
          label="Confirm New Password"
          value={confirmPassword}
          visible={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
          onChange={setConfirmPassword}
          placeholder="Re-enter new password"
        />

        {error && (
          <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <p className="text-[11px] text-slate-500">
          Forgot your current password? Ask your Admin to issue a new password.
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-deep hover:bg-brand-dark disabled:opacity-50 text-white px-5 py-2 text-sm font-semibold"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}

function PasswordField({
  label,
  value,
  visible,
  onToggle,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  visible: boolean;
  onToggle: () => void;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 pr-10 text-sm outline-none focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
