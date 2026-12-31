"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { AuthUser, UserRole } from "@/lib/types";

export function SignInView({ onSignedIn }: { onSignedIn: (user: AuthUser) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const activeInputRef = useRef<HTMLInputElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const scrollActiveIntoView = useCallback((el?: HTMLInputElement | null) => {
    const target = el ?? activeInputRef.current;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const updateInset = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardInset(inset > 80 ? inset : 0);
    };
    const handleResize = () => {
      updateInset();
      if (activeInputRef.current && document.activeElement === activeInputRef.current) {
        scrollActiveIntoView(activeInputRef.current);
      }
    };
    vv.addEventListener("resize", handleResize);
    vv.addEventListener("scroll", updateInset);
    return () => {
      vv.removeEventListener("resize", handleResize);
      vv.removeEventListener("scroll", updateInset);
    };
  }, [scrollActiveIntoView]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  function handleInputFocus(e: React.FocusEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    activeInputRef.current = input;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      scrollActiveIntoView(input);
    }, 250);
  }

  function handleInputBlur(e: React.FocusEvent<HTMLInputElement>) {
    if (activeInputRef.current === e.currentTarget) {
      activeInputRef.current = null;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const text = await res.text();
      if (!res.ok) {
        let msg = "Invalid email or password.";
        try {
          const j = JSON.parse(text);
          msg = j.message || j.error || msg;
        } catch {
          // keep default
        }
        setError(msg);
        return;
      }
      const data = JSON.parse(text) as { user?: Partial<AuthUser> };
      const u = data.user;
      if (!u?.id || !u?.email) {
        setError("Unexpected login response from server.");
        return;
      }
      const roleRaw = String(u.role || "employee").toLowerCase();
      const role: UserRole =
        roleRaw === "admin" || roleRaw === "accountant" ? roleRaw : "employee";
      onSignedIn({
        id: u.id,
        name: u.name || u.email.split("@")[0],
        email: u.email,
        role,
        banned: u.banned,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-[100dvh] bg-gradient-to-br from-slate-100 via-[#eef3fb] to-blue-50 flex items-start md:items-center justify-center p-4 pt-6 sm:p-6 transition-[padding] duration-150"
      style={keyboardInset > 0 ? { paddingBottom: `${keyboardInset + 24}px` } : undefined}
    >
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 rounded-3xl bg-white shadow-[0_24px_60px_-15px_rgba(11,74,153,0.18)] border border-slate-200/70 overflow-hidden">
        {/* Left Brand Panel */}
        <div className="hidden md:flex flex-col justify-between bg-gradient-to-br from-[#072a5c] via-brand-deep to-brand-bright text-white p-10 relative overflow-hidden">
          <div className="absolute -top-20 -right-20 h-60 w-60 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-300/15 blur-2xl" />

          <div className="relative z-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Document Uploader Logo"
              className="h-14 w-14 rounded-2xl shadow-lg mb-6 object-cover"
            />
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Document Uploader
            </h1>
            <p className="text-sm text-blue-100/90 mt-2.5 leading-relaxed">
              Centralized billing portal to capture, verify, approve, and automate TallyPrime entries across your team.
            </p>
          </div>

          <div className="relative z-10 space-y-3.5 mt-10">
            <FeatureRow
              icon={<Sparkles className="h-4 w-4 text-sky-200" />}
              text="Automated multi-bill extraction"
            />
            <FeatureRow
              icon={<CheckCircle2 className="h-4 w-4 text-emerald-300" />}
              text="Approval workflow & monthly PDF reports"
            />
            <FeatureRow
              icon={<ShieldCheck className="h-4 w-4 text-blue-200" />}
              text="Role-based access for every team member"
            />
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="p-6 sm:p-10 flex flex-col justify-center">
          <div className="md:hidden text-center mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Document Uploader Logo"
              className="h-14 w-14 rounded-2xl shadow-md mb-3 mx-auto object-cover"
            />
            <h1 className="text-xl font-extrabold text-slate-900">Document Uploader</h1>
          </div>

          <div className="mb-5 sm:mb-6">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Welcome back</h2>
            <p className="text-sm text-slate-500 mt-1">
              Sign in with your company account created by your admin.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                placeholder="name@company.com"
                autoComplete="email"
                className="w-full scroll-my-24 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-base sm:text-sm text-slate-900 outline-none focus:bg-white focus:border-brand-bright focus:ring-4 focus:ring-brand-soft transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={handleInputFocus}
                  onBlur={handleInputBlur}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full scroll-my-24 rounded-xl border border-slate-200 bg-slate-50/60 pl-4 pr-11 py-3 text-base sm:text-sm text-slate-900 outline-none focus:bg-white focus:border-brand-bright focus:ring-4 focus:ring-brand-soft transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-deep to-brand-bright hover:brightness-110 disabled:opacity-60 text-white font-bold py-3.5 text-sm transition shadow-[0_8px_20px_-6px_rgba(11,74,153,0.45)] mt-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FeatureRow({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-blue-50/95">
      <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <span className="font-medium">{text}</span>
    </div>
  );
}
