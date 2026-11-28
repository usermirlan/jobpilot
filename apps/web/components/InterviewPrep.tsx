"use client";
import NextLink from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { call } from "@/lib/client";
import { initials, logoBg } from "@/lib/format";
import type { AppFull, Question } from "@/lib/types";
import { Back, Bulb, Check, Refresh, Spark, Timer } from "./icons";

const KIND = {
  tech: { label: "Техникалык", color: "#60a5fa" },
  behavioral: { label: "Жүрүм-турум", color: "#e879f9" },
  company: { label: "Компания", color: "#ffb547" },
} as const;
type Filter = "all" | keyof typeof KIND | "todo";

function scoreTone(s: number) {
  if (s >= 75) return { color: "#4ade80", label: "Күчтүү" };
  if (s >= 50) return { color: "#ffb547", label: "Жаман эмес" };
  return { color: "#f87171", label: "Иштеш керек" };
}

function Ring({ value, size = 120, label }: { value: number; size?: number; label: string }) {
  const r = size / 2 - 10;
  const C = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => { const t = setTimeout(() => setV(value), 60); return () => clearTimeout(t); }, [value]);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="shrink-0">
      <defs><linearGradient id="ir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd28a" /><stop offset=".5" stopColor="#ff7a4d" /><stop offset="1" stopColor="#e879f9" /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ir)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - v / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.75,.2,1)" }} />
      <text x="50%" y="52%" textAnchor="middle" fill="var(--ink)" style={{ font: `800 ${size / 4}px var(--font-sans)` }}>{Math.round(value)}<tspan fill="var(--muted)" style={{ font: `700 ${size / 8}px var(--font-sans)` }}>%</tspan></text>
      <text x="50%" y="68%" textAnchor="middle" fill="var(--muted)" style={{ font: "500 11px var(--font-sans)" }}>даярдык</text>
    </svg>
  );
}

function useTimer(active: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!active) return;
    setS(0);
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function QuestionCard({ q, n, onSaved }: { q: Question; n: number; onSaved: (q: Question) => void }) {
  const [answer, setAnswer] = useState(q.answer ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [practice, setPractice] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const time = useTimer(practice);
  const k = KIND[q.kind];
  const fb = q.feedback;
  const tone = fb ? scoreTone(fb.score) : null;
  const dirty = answer.trim() !== (q.answer ?? "").trim();

  async function submit() {
    setBusy(true); setErr(null); setPractice(false);
    try { onSaved(await call<Question>(`/applications/${q.applicationId}/questions/${q.id}`, "PATCH", { answer })); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <article className="glass rise flex flex-col gap-4 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: `${Math.min(n, 8) * 50}ms` }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-panel font-mono text-xs font-bold text-muted">{n + 1}</span>
        <span className="rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide" style={{ color: k.color, background: `color-mix(in srgb, ${k.color} 14%, transparent)` }}>{k.label}</span>
        {q.topic && q.topic !== k.label && <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-ink-2">{q.topic}</span>}
        {fb && tone && <span className="ml-auto flex items-center gap-1.5 font-mono text-sm font-bold" style={{ color: tone.color }}><Check size={14} />{fb.score}</span>}
      </div>
      <h3 className="text-[17px] font-semibold leading-snug sm:text-lg">{q.question}</h3>
      {q.hint && (
        <div>
          <button onClick={() => setHint((v) => !v)} aria-expanded={hint} className="flex items-center gap-1.5 text-[13px] font-semibold text-amber hover:underline"><Bulb size={15} /> {hint ? "Кеңешти жашыруу" : "Кеңеш көрүү"}</button>
          {hint && <p className="mt-2 rounded-xl border border-amber/25 bg-amber/[.07] px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-2">{q.hint}</p>}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onFocus={() => !q.answer && !answer && setPractice(true)}
          rows={5}
          maxLength={6000}
          className="field resize-y leading-relaxed"
          placeholder="Жообуңду маекте айткандай жаз…"
          aria-label={`${n + 1}-суроого жооп`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-3 text-xs text-muted">
            <span>{answer.split(/\s+/).filter(Boolean).length} сөз</span>
            {practice && <span className="flex items-center gap-1 font-mono text-amber"><Timer size={13} /> {time}</span>}
          </span>
          <button onClick={submit} disabled={busy || !answer.trim() || (!dirty && !!fb)} className="btn-primary flex h-10 items-center gap-2 rounded-xl px-4 text-[13px]">
            <Spark size={15} /> {busy ? "Бааланууда…" : fb ? (dirty ? "Кайра баалоо" : "Бааланды") : "Баа алуу"}
          </button>
        </div>
        {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-[13px] text-rose">{err}</p>}
      </div>
      {busy && <div className="flex flex-col gap-2">{[90, 70, 80].map((w, i) => <span key={i} className="skeleton h-3 rounded" style={{ width: `${w}%` }} />)}</div>}
      {fb && tone && !busy && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel/60 p-4">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold" style={{ color: tone.color }}>{tone.label}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line"><span className="grow block h-full rounded-full" style={{ width: `${fb.score}%`, background: tone.color }} /></span>
            <span className="font-mono text-sm font-bold">{fb.score}/100</span>
          </div>
          {fb.good.length > 0 && <ul className="flex flex-col gap-1.5 text-[13px] leading-relaxed">{fb.good.map((g) => <li key={g} className="flex gap-2"><span className="text-mint">✓</span><span className="text-ink-2">{g}</span></li>)}</ul>}
          {fb.improve.length > 0 && <ul className="flex flex-col gap-1.5 text-[13px] leading-relaxed">{fb.improve.map((g) => <li key={g} className="flex gap-2"><span className="text-amber">→</span><span className="text-ink-2">{g}</span></li>)}</ul>}
          {fb.sample && (
            <div>
              <button onClick={() => setShowSample((v) => !v)} className="text-[13px] font-semibold text-pink hover:underline">{showSample ? "Үлгүнү жашыруу" : "Жакшыртылган үлгү жоопту көрүү"}</button>
              {showSample && <p className="mt-2 whitespace-pre-line rounded-xl border border-pink/25 bg-pink/[.06] p-3 text-[13px] leading-relaxed text-ink-2">{fb.sample}</p>}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function InterviewPrep({ app, initial, aiMode }: { app: AppFull; initial: Question[]; aiMode: "llm" | "offline" }) {
  const [qs, setQs] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const top = useRef<HTMLDivElement>(null);

  const answered = qs.filter((q) => q.feedback);
  const avg = answered.length ? answered.reduce((a, q) => a + q.feedback!.score, 0) / answered.length : 0;
  const readiness = qs.length ? (answered.length / qs.length) * avg : 0;
  const shown = useMemo(() => qs.filter((q) => filter === "all" || (filter === "todo" ? !q.feedback : q.kind === filter)), [qs, filter]);
  const weakest = [...answered].sort((a, b) => a.feedback!.score - b.feedback!.score)[0];

  async function generate() {
    setBusy(true); setErr(null);
    try {
      const r = await call<{ questions: Question[] }>(`/applications/${app.id}/questions`, "POST");
      setQs(r.questions);
      top.current?.scrollIntoView({ behavior: "smooth" });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const chip = (k: Filter, label: string, count: number) => (
    <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
      className={`shrink-0 rounded-full px-3 py-[7px] text-[13px] font-semibold transition ${filter === k ? "" : "border border-line-2 text-ink-2 hover:text-ink"}`}
      style={filter === k ? { background: "var(--chip)", color: "var(--chip-ink)" } : undefined}>
      {label} <span className="font-mono text-xs opacity-70">{count}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-5" ref={top}>
      <NextLink href={`/applications/${app.id}`} className="flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink"><Back size={16} /> Арызга кайтуу</NextLink>

      <header className="glass rise flex flex-col gap-5 rounded-[22px] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-[#0b0d12]" style={{ background: logoBg(app.company) }}>{initials(app.company)}</span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="font-mono text-xs text-muted">МАЕККЕ ДАЯРДАНУУ</span>
            <h1 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] sm:text-3xl">{app.company} <span className="grad-text">· {app.role}</span></h1>
            <p className="text-[13px] text-muted">
              {qs.length ? `${answered.length}/${qs.length} суроого жооп берилди${answered.length ? ` · орточо баа ${Math.round(avg)}` : ""}.` : "Вакансия жана резюмеңиз боюнча суроолор түзүлөт."}
              {aiMode === "offline" && " Офлайн режим: суроолор даяр банктан, баа эрежелер менен."}
            </p>
          </div>
        </div>
        {qs.length > 0 && <Ring value={readiness} label={`Даярдык ${Math.round(readiness)}%`} />}
      </header>

      {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2.5 text-[13px] text-rose">{err}</p>}

      {qs.length === 0 ? (
        <div className="spin-border rise rounded-[22px] p-[1.5px]">
          <div className="ai-panel flex flex-col items-center gap-4 rounded-[21px] px-6 py-14 text-center">
            <Spark size={34} className="text-pink" />
            <p className="text-xl font-bold">Машыгууну баштайлы</p>
            <p className="max-w-md text-sm text-muted">10го жакын суроо: техникалык (вакансиянын талаптары боюнча), жүрүм-турум (STAR) жана компания жөнүндө. Ар бир жоопко баа жана кеңеш аласыз.</p>
            <button onClick={generate} disabled={busy} className="btn-primary flex h-12 items-center gap-2 rounded-xl px-6 text-[15px]"><Spark size={18} /> {busy ? "Суроолор түзүлүүдө…" : "Суроолорду түзүү"}</button>
          </div>
        </div>
      ) : (
        <>
          {weakest && weakest.feedback!.score < 60 && (
            <div className="rise flex items-start gap-3 rounded-2xl border border-amber/30 bg-amber/10 p-4 text-sm">
              <Bulb size={18} className="mt-0.5 shrink-0 text-amber" />
              <span>Эң алсыз жооп: <b>{weakest.topic || KIND[weakest.kind].label}</b> ({weakest.feedback!.score}). Ага кайра жооп жазып көрүңүз — кеңештер карточкада.</span>
            </div>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="scroll-x -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {chip("all", "Баары", qs.length)}
              {chip("todo", "Жооп жок", qs.length - answered.length)}
              {(["tech", "behavioral", "company"] as const).map((k) => chip(k, KIND[k].label, qs.filter((q) => q.kind === k).length))}
            </div>
            <button onClick={generate} disabled={busy} className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line-2 px-3.5 py-2 text-[13px] font-semibold text-ink-2 hover:border-amber/50 hover:text-ink">
              <Refresh size={14} className={busy ? "animate-spin" : ""} /> Жаңы суроолор
            </button>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            {shown.map((q) => <QuestionCard key={q.id} q={q} n={qs.indexOf(q)} onSaved={(nq) => setQs((xs) => xs.map((x) => (x.id === nq.id ? nq : x)))} />)}
          </div>
          {shown.length === 0 && <p className="rounded-2xl border border-dashed border-line-2 p-8 text-center text-sm text-muted">Бул топто суроо жок.</p>}
        </>
      )}
    </div>
  );
}
