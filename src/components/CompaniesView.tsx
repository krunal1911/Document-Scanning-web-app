"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Edit3, Loader2, Search, X } from "lucide-react";
import { GST_REGISTRATION_TYPES, INDIAN_STATES, ServerCompany } from "@/lib/types";

export function CompaniesView() {
  const [companies, setCompanies] = useState<ServerCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [editingCompany, setEditingCompany] = useState<ServerCompany | null>(null);

  const loadAll = useCallback(async () => {
    const cRes = await fetch("/api/companies?limit=100", { cache: "no-store" });
    if (cRes.ok) {
      const data = await cRes.json();
      setCompanies(Array.isArray(data) ? data : []);
    }
  }, []);

  useEffect(() => {
    void loadAll().finally(() => setLoading(false));
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadAll();
    }, 20000);
    const onFocus = () => {
      if (!document.hidden) void loadAll();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) =>
      [c.name, c.gstin, c.pan, c.state, c.tallyLedgerName, c.phone, c.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [companies, query]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Companies &amp; Tally Party Ledgers
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database party masters. Click <strong>Edit</strong> to update Tally ledger, GSTIN, PAN, state, or contact details (syncs automatically to TallyPrime).
          </p>
        </div>
        <span className="rounded-full bg-brand-soft text-brand-deep px-3 py-1 text-xs font-bold">
          {companies.length} Companies
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, Tally ledger, GSTIN, PAN, state, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-sm outline-none focus:bg-white focus:border-brand-bright focus:ring-2 focus:ring-brand-soft"
          />
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-brand-bright" />
            Loading companies and Tally ledgers...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-16 text-center text-sm text-slate-500">
            <Building2 className="h-9 w-9 mx-auto text-slate-300 mb-2" />
            {companies.length === 0 ? "No companies created yet." : "No matching companies."}
          </div>
        ) : (
          filtered.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
                  {c.gstRegistrationType && (
                    <span className="rounded-full bg-blue-50 text-brand-deep px-2.5 py-0.5 text-[10.5px] font-bold">
                      {c.gstRegistrationType}
                    </span>
                  )}
                  {c.isActive === false && (
                    <span className="rounded-full bg-red-50 text-red-700 px-2.5 py-0.5 text-[10.5px] font-bold">
                      Inactive
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Tally Party Ledger:</strong>{" "}
                  <span className="text-brand-deep font-semibold">
                    {c.tallyLedgerName || c.name}
                  </span>
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  {[
                    c.gstin ? `GSTIN: ${c.gstin}` : null,
                    c.pan ? `PAN: ${c.pan}` : null,
                    c.state,
                    c.creditPeriod ? `Terms: ${c.creditPeriod}` : null,
                  ]
                    .filter(Boolean)
                    .join(" • ") || "—"}
                </p>
                {(c.phone || c.email || (c.bankDetails?.length ?? 0) > 0) && (
                  <p className="text-[11.5px] text-slate-500">
                    {[
                      c.phone ? `Tel: ${c.phone}` : null,
                      c.email,
                      c.bankDetails && c.bankDetails.length > 0
                        ? `${c.bankDetails.length} Bank Account${c.bankDetails.length > 1 ? "s" : ""}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingCompany(c)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-brand-soft hover:border-brand-bright/40 px-3 py-1.5 text-xs font-semibold text-brand-deep transition"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Company
              </button>
            </div>
          ))
        )}
      </div>

      {editingCompany && (
        <EditCompanyModal
          company={editingCompany}
          onClose={() => setEditingCompany(null)}
          onSaved={async () => {
            setEditingCompany(null);
            await loadAll();
            flash("Company Tally ledger updated & queued for TallyPrime");
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

function EditCompanyModal({
  company,
  onClose,
  onSaved,
}: {
  company: ServerCompany;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [tallyLedgerName, setTallyLedgerName] = useState(company.tallyLedgerName || company.name);
  const [gstin, setGstin] = useState(company.gstin || "");
  const [pan, setPan] = useState(company.pan || "");
  const [gstRegistrationType, setGstRegistrationType] = useState(company.gstRegistrationType || "");
  const [state, setState] = useState(company.state || "");
  const [address, setAddress] = useState(company.address || "");
  const [phone, setPhone] = useState(company.phone || "");
  const [email, setEmail] = useState(company.email || "");
  const [creditPeriod, setCreditPeriod] = useState(company.creditPeriod || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!tallyLedgerName.trim()) {
      setError("Tally Party Ledger Name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/companies/${encodeURIComponent(company.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tallyLedgerName: tallyLedgerName.trim(),
          gstin: gstin.trim().toUpperCase() || null,
          pan: pan.trim().toUpperCase() || null,
          gstRegistrationType: gstRegistrationType.trim() || null,
          state: state.trim() || null,
          address: address.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          creditPeriod: creditPeriod.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || data?.message || `Update failed (HTTP ${res.status})`);
        return;
      }
      await onSaved();
    } catch {
      setError("Network error while saving company.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <form
        onSubmit={save}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg text-slate-900 truncate">Edit {company.name}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tally Party Ledger Name *
            </label>
            <input
              value={tallyLedgerName}
              onChange={(e) => setTallyLedgerName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GSTIN</label>
            <input
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">PAN</label>
            <input
              value={pan}
              onChange={(e) => setPan(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">GST Reg. Type</label>
            <select
              value={gstRegistrationType}
              onChange={(e) => setGstRegistrationType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
            >
              <option value="">None</option>
              {GST_REGISTRATION_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">State (TallyPrime)</label>
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white outline-none focus:border-brand-bright"
            >
              <option value="">None</option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Credit Period</label>
            <input
              value={creditPeriod}
              onChange={(e) => setCreditPeriod(e.target.value)}
              placeholder="e.g. 30 Days"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Address</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-bright"
            />
          </div>
        </div>
        {error && (
          <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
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
            className="rounded-xl bg-brand-deep hover:bg-brand-dark text-white px-5 py-2 text-sm font-semibold"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
