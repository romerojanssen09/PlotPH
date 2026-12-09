"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "signup" && !consent) {
      setError("Please review and accept the Privacy Policy and Terms of Service to create an account.");
      return;
    }

    setBusy(true);
    try {
      const { authClient } = await import("@/lib/auth-client");
      if (mode === "signin") {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) {
          setError(res.error.message || "Invalid email or password.");
          setBusy(false);
          return;
        }
      } else {
        const res = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Could not create your account.");
          setBusy(false);
          return;
        }
      }

      const nextParam = searchParams.get("next");
      if (nextParam && nextParam.startsWith("/")) {
        router.push(nextParam);
        router.refresh();
        return;
      }

      const sessionRes = await fetch("/api/session");
      const sessionData = sessionRes.ok ? await sessionRes.json() : null;
      const role = sessionData?.user?.role;
      router.push(role === "admin" ? "/admin" : "/explore");
      router.refresh();
    } catch {
      setError("Authentication failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-[#DCD6C8] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <img src="/plotph-mark.svg" alt="PlotPH mark" className="h-10 w-10 rounded-lg" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#184638]">
              {mode === "signin" ? "Sign in to PlotPH" : "Create your PlotPH account"}
            </h1>
            <p className="text-xs text-[#4A5D56]">One account to list land blocks or make offers.</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-xl bg-[#F1EDE4] p-1 text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`rounded-lg py-2 ${mode === "signin" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-lg py-2 ${mode === "signup" ? "bg-white text-[#184638] shadow-xs" : "text-[#4A5D56]"}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" ? (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-[#16221E]">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Juan Dela Cruz"
                className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#16221E]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#16221E]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1 w-full rounded-xl border border-[#DCD6C8] px-3.5 py-2.5 text-sm"
            />
          </div>

          {mode === "signup" ? (
            <label className="flex items-start gap-2.5 text-xs text-[#4A5D56]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#DCD6C8] accent-[#184638]"
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" className="font-semibold text-[#184638] underline">
                  Terms of Service
                </Link>{" "}
                and consent to the processing of my minimal account data under the{" "}
                <Link href="/privacy" className="font-semibold text-[#184638] underline">
                  Privacy Policy (RA 10173)
                </Link>
                .
              </span>
            </label>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#B42318]">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#184638] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A] disabled:opacity-60"
          >
            {busy ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-14 text-sm text-[#4A5D56]">Loading sign in...</div>}>
      <AuthForm />
    </Suspense>
  );
}
