"use client";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { STAGES, STAGE_META, type AppFull, type Stage } from "@/lib/types";
import { Back, Spark } from "./icons";

const STEPS = ["Вакансия окулууда…", "Талаптар табылууда…", "Резюме менен салыштырылууда…", "Кеңештер жазылууда…"];

export function NewApplication() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [desc, setDesc] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body: Record<string, string> = {};
    for (const [k, v] of Object.entries(f)) if (v.trim()) body[k] = v.trim();
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 700);
    try {
      const app = await call<AppFull>("/applications", "POST", body);
      router.push(`/applications/${app.id}`);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    } finally {
      clearInterval(timer);
    }
  }

  const analyses = desc.trim().length > 40;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <NextLink href="/" className="flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink"><Back size={16} /> Тактага кайтуу</NextLink>
      <header className="flex flex-col gap-1.5">
        <h1 className="rise text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">Жаңы <span className="grad-text">вакансия</span></h1>
        <p className="text-sm text-muted">Вакансиянын толук текстин чаптаңыз: AI аны резюмеңиз менен салыштырып, дал келүүнү эсептейт.</p>
      </header>

      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <div className="glass rise flex flex-col gap-4 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Компания *<input name="company" required maxLength={160} className="field" placeholder="TengriTech" /></label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Кызмат *<input name="role" required maxLength={200} className="field" placeholder="Python / FastAPI Developer" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Формат
              <select name="mode" className="field" defaultValue="">
                <option value="">—</option><option>Remote</option><option>Гибрид</option><option>Офис</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Этап
              <select name="stage" className="field" defaultValue="saved">
                {STAGES.filter((s) => s !== "rejected").map((s: Stage) => <option key={s} value={s}>{STAGE_META[s].label}</option>)}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Шаар<input name="location" maxLength={120} className="field" placeholder="Бишкек" /></label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Айлык<input name="salary" maxLength={80} className="field" placeholder="$1200–1600" /></label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Шилтеме<input name="url" type="url" className="field" placeholder="https://…" /></label>
        </div>

        <div className="glass rise flex flex-col gap-3 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
          <label className="flex flex-1 flex-col gap-1.5 text-[13px] font-semibold text-ink-2">
            <span className="flex items-center justify-between">Вакансиянын тексти <span className="font-mono text-xs font-normal text-muted">{desc.length}/20000</span></span>
            <textarea name="description" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={20000} rows={14} className="field min-h-64 flex-1 resize-y font-normal leading-relaxed" placeholder={"Талаптар:\n• Python 3, FastAPI\n• PostgreSQL, Redis\n• Docker…"} />
          </label>
          {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2.5 text-[13px] text-rose">{err}</p>}
          <button disabled={busy} className="btn-primary flex h-12 items-center justify-center gap-2 rounded-xl text-[15px]">
            <Spark size={18} />
            {busy ? STEPS[analyses ? step : 0] : analyses ? "Сактоо жана талдоо" : "Сактоо"}
          </button>
          <p className="text-center text-xs text-muted">{analyses ? "Сактаганда AI талдоо автоматтык түрдө жасалат." : "Текст 40 белгиден узун болсо, талдоо автоматтык жасалат."}</p>
        </div>
      </form>
    </div>
  );
}
