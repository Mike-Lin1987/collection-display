"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, LogOut } from "lucide-react";

export function ManagementGate({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/management-session", { cache: "no-store" })
      .then(async (response) => response.json() as Promise<{ authenticated?: boolean }>)
      .then((result) => setAuthenticated(Boolean(result.authenticated)))
      .catch(() => setAuthenticated(false));
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/management-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as { authenticated?: boolean; error?: string };
      if (!response.ok || !result.authenticated) throw new Error(result.error || "登入失敗。");
      setPassword("");
      setAuthenticated(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "登入失敗。");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/management-session", { method: "DELETE" });
    setAuthenticated(false);
  }

  if (authenticated === null) {
    return (
      <div className="flex min-h-56 items-center justify-center text-stone-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 檢查管理權限
      </div>
    );
  }

  if (!authenticated) {
    return (
      <section className="mx-auto max-w-md rounded-[12px] border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-stone-950">開啟相片辨識工具</h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          AI 辨識會產生使用費用，因此需要先輸入管理密碼。這台裝置登入後會保留 30 天。
        </p>
        <form onSubmit={signIn} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-stone-700">
            管理密碼
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-12 w-full rounded-[8px] border border-stone-300 px-3 outline-none focus:border-amber-500"
              required
            />
          </label>
          {error ? <p className="rounded-[8px] bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-12 w-full items-center justify-center rounded-[8px] bg-stone-950 px-4 font-medium text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            登入
          </button>
        </form>
      </section>
    );
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-stone-600 hover:bg-stone-100"
        >
          <LogOut className="h-4 w-4" /> 登出相片工具
        </button>
      </div>
      {children}
    </div>
  );
}
