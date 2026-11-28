"use client";
import NextLink from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Arrow, Check, Logo } from "./icons";
import { useI18n } from "./I18n";
import { LangSwitcher } from "./LangSwitcher";
import { ThemeToggle } from "./ThemeToggle";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const { lang, d } = useI18n();
  const t = d.auth;
  const [err, setErr] = useState<string | null>(params.get("expired") ? t.expired : null);
  const errorFor = (status: number) =>
    status === 401 ? t.errWrong : status === 409 ? t.errExists : status === 400 ? t.errInvalid : status === 502 ? t.errDown : t.errGeneric;
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), ...(mode === "register" ? { lang } : {}) };
    const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) {
      setErr(errorFor(res.status));
      setBusy(false);
      return;
    }
    router.replace(mode === "register" ? "/resume?welcome=1" : "/");
    router.refresh();
  }

  async function demo() {
    setBusy(true);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "demo@jobpilot.dev", password: "demo12345" }) });
    if (res.ok) { router.replace("/"); router.refresh(); }
    else { setErr(res.status === 401 ? t.demoMissing : errorFor(res.status)); setBusy(false); }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="flex items-center gap-2.5 text-xl font-extrabold">
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[#ffc56b] to-[#ff6b4a] text-[#0b0d12] shadow-[0_8px_26px_rgba(255,120,60,.45)]"><Logo size={20} /></span>
          JobPilot
        </div>
        <div className="flex max-w-xl flex-col gap-8">
          <h1 className="rise text-5xl font-extrabold leading-[1.05] tracking-[-0.04em]">
            {t.heroA}<span className="grad-text">{t.heroB}</span>
          </h1>
          <ul className="flex flex-col gap-4">
            {t.points.map((p, i) => (
              <li key={p} className="rise flex items-start gap-3 text-[15px] text-ink-2" style={{ animationDelay: `${120 + i * 90}ms` }}>
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-mint/15 text-mint"><Check size={14} /></span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <span className="font-mono text-xs text-muted">NestJS · PostgreSQL · Next.js · LLM</span>
      </section>

      <section className="flex flex-col p-5 sm:p-10">
        <div className="flex items-center justify-between gap-2 lg:justify-end">
          <span className="flex items-center gap-2 text-lg font-extrabold lg:hidden">
            <span className="grid size-9 place-items-center rounded-[10px] bg-gradient-to-br from-[#ffc56b] to-[#ff6b4a] text-[#0b0d12]"><Logo size={17} /></span>
            JobPilot
          </span>
          <div className="flex items-center gap-2">
            <LangSwitcher className="w-[118px]" syncProfile={false} />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <form onSubmit={submit} className="glass rise flex w-full max-w-[420px] flex-col gap-4 rounded-3xl p-7 sm:p-8">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-2xl font-extrabold tracking-tight">{mode === "login" ? t.loginTitle : t.registerTitle}</h2>
              <p className="text-sm text-muted">{mode === "login" ? t.loginSub : t.registerSub}</p>
            </div>
            {mode === "register" && (
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">
                {t.name}
                <input name="name" required minLength={2} autoComplete="name" className="field" placeholder={t.namePh} />
              </label>
            )}
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">
              {t.email}
              <input name="email" type="email" required autoComplete="email" className="field" placeholder="you@example.com" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">
              {t.password}
              <input name="password" type="password" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} className="field" placeholder={mode === "register" ? t.passwordPh : "••••••••"} />
            </label>
            {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2.5 text-[13px] text-rose">{err}</p>}
            <button disabled={busy} className="btn-primary mt-1 flex h-12 items-center justify-center gap-2 rounded-xl text-[15px]">
              {busy ? t.wait : mode === "login" ? t.login : t.register} {!busy && <Arrow size={17} />}
            </button>
            {mode === "login" && (
              <button type="button" onClick={demo} disabled={busy} className="h-11 rounded-xl border border-line-2 text-sm font-semibold text-ink-2 transition hover:border-amber/50 hover:text-ink">
                {t.demo}
              </button>
            )}
            <p className="text-center text-[13px] text-muted">
              {mode === "login" ? t.noAccount : t.haveAccount}
              <NextLink href={mode === "login" ? "/register" : "/login"} className="font-semibold text-amber hover:underline">
                {mode === "login" ? t.register : t.login}
              </NextLink>
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}
