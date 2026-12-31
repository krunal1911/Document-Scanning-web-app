"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from "lucide-react";

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  banned?: boolean;
}

const ROLES = ["employee", "accountant", "admin"] as const;

export function EmployeesView({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("employee");
  const [showPassword, setShowPassword] = useState(false);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingBan, setPendingBan] = useState<ManagedUser | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || data?.error || `Could not load users (HTTP ${res.status})`);
        return;
      }
      const list = Array.isArray(data?.users) ? data.users : [];
      setUsers(
        list.map((u: any) => ({
          id: String(u.id || ""),
          name: String(u.name || "").trim() || String(u.email || "").split("@")[0],
          email: String(u.email || "").trim(),
          role: String(u.role || "employee").trim().toLowerCase(),
          banned: Boolean(u.banned),
        }))
      );
    } catch {
      setError("Network error while loading team accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadUsers();
    }, 20000);
    const onFocus = () => {
      if (!document.hidden) void loadUsers();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email, u.role].join(" ").toLowerCase().includes(q)
    );
  }, [users, query]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError("Enter employee full name.");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleanName, email: cleanEmail, password, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || data?.error || `Could not create account (HTTP ${res.status})`);
        return;
      }
      setSuccess(`Created ${cleanName} (${role}) — ${cleanEmail}`);
      setName("");
      setEmail("");
      setPassword("");
      setRole("employee");
      await loadUsers();
    } catch {
      setError("Network error while creating account.");
    } finally {
      setCreating(false);
    }
  }

  async function handleChangeRole(userId: string, newRole: string) {
    setError(null);
    const res = await fetch("/api/admin/users/role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role: newRole }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.message || data?.error || "Could not update role.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
  }

  async function handleToggleBan(target: ManagedUser) {
    const banned = !target.banned;
    setPendingBan(null);
    setError(null);
    const res = await fetch("/api/admin/users/ban", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: target.id, banned }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.message || data?.error || "Could not update account status.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, banned } : u)));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Add & Manage Employees
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Create login accounts, assign roles, or disable access for team members.
          </p>
        </div>
        <button
          onClick={() => void loadUsers()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Create Form */}
        <form
          onSubmit={handleCreate}
          className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-soft flex items-center justify-center text-brand-deep">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Add New Employee</h3>
              <p className="text-xs text-slate-500">Assign credentials and role.</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Rahul Sharma"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="employee@company.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:bg-white focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Temporary Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-3.5 pr-10 py-2.5 text-sm outline-none focus:bg-white focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Assign Role</label>
            <div className="flex flex-wrap gap-2">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border capitalize transition ${
                    role === r
                      ? "bg-brand-deep text-white border-brand-deep"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              {role === "admin"
                ? "Full access including employee management and rejected bill alerts."
                : role === "accountant"
                ? "Can scan bills, view company history, approve/reject, and download."
                : "Can scan, verify, and upload bills only."}
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-deep to-brand-bright hover:brightness-110 disabled:opacity-50 text-white font-bold py-3 text-sm shadow-sm transition"
          >
            {creating && <Loader2 className="h-4 w-4 animate-spin" />}
            {creating ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        {/* Team Accounts List */}
        <div className="xl:col-span-3 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, or role..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-sm outline-none focus:bg-white focus:border-brand-bright"
              />
            </div>
            <span className="rounded-full bg-brand-soft text-brand-deep px-3 py-1 text-xs font-bold shrink-0">
              {users.length} Total
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {loading && users.length === 0 ? (
              <div className="flex items-center justify-center py-16 gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-bright" />
                Loading accounts...
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                <Users className="h-9 w-9 mx-auto text-slate-300 mb-2" />
                {users.length === 0 ? "No accounts found." : "No matching accounts."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const initial = u.name.trim()[0]?.toUpperCase() || "U";
                  return (
                    <div
                      key={u.id}
                      className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-blue-50/20 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                            u.banned
                              ? "bg-red-100 text-red-700"
                              : "bg-brand-soft text-brand-deep"
                          }`}
                        >
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 truncate">{u.name}</p>
                            {isSelf && (
                              <span className="rounded-full bg-brand-soft text-brand-deep px-2 py-0.5 text-[10px] font-bold">
                                You
                              </span>
                            )}
                            {u.banned && (
                              <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[10px] font-bold">
                                Disabled
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">{u.email}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelf ? (
                          <span className="rounded-full bg-indigo-100 text-brand-deep px-3 py-1 text-[11px] font-bold uppercase">
                            {u.role}
                          </span>
                        ) : (
                          <>
                            <select
                              value={u.role}
                              onChange={(e) => void handleChangeRole(u.id, e.target.value)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-brand-bright capitalize"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setPendingBan(u)}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                u.banned
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                              }`}
                            >
                              {u.banned ? "Enable" : "Disable"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {pendingBan && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-bold text-lg text-slate-900">
              {pendingBan.banned ? "Enable Account?" : "Disable Account?"}
            </h3>
            <p className="text-sm text-slate-600">
              {pendingBan.banned
                ? `Allow ${pendingBan.name} (${pendingBan.email}) to sign in again?`
                : `${pendingBan.name} (${pendingBan.email}) will not be able to sign in until re-enabled.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingBan(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleToggleBan(pendingBan)}
                className={`rounded-xl px-5 py-2 text-sm font-semibold text-white ${
                  pendingBan.banned
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {pendingBan.banned ? "Enable" : "Disable"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
