"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { call } from "@/lib/client";
import { ago } from "@/lib/format";
import { Check, Doc, Spark } from "./icons";

const SKILLS = ["Python", "FastAPI", "Django", "Flask", "Node.js", "NestJS", "TypeScript", "JavaScript", "React", "Next.js", "Vue", "PostgreSQL", "MySQL", "Redis", "Celery", "RabbitMQ", "Kafka", "Docker", "Kubernetes", "Git", "Linux", "AWS", "GraphQL", "WebSocket", "pytest", "Jest"];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TEMPLATE = `Атыңыз — Junior Python Developer, Шаар.
Стек: Python, FastAPI, PostgreSQL, Docker, Git.

Долбоорлор:
• Долбоордун аты — эмне кылат, кайсы технологиялар, бир сан (тесттер, колдонуучулар).
• …

Билим: …
Тилдер: кыргызча, орусча, англисче (B1).`;

export function ResumeEditor({ initial, updatedAt, welcome }: { initial: string; updatedAt: string | null; welcome: boolean }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [at, setAt] = useState(updatedAt);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const found = useMemo(() => SKILLS.filter((s) => new RegExp(`(^|[^\\p{L}])${esc(s)}($|[^\\p{L}])`, "iu").test(text)), [text]);
  const words = text.split(/\s+/).filter(Boolean).length;
  const score = Math.min(100, Math.round(Math.min(words / 180, 1) * 55 + Math.min(found.length / 8, 1) * 30 + (/\d/.test(text) ? 15 : 0)));
  const dirty = text !== saved;

  async function save() {
    setBusy(true); setErr(null);
    try {
      const r = await call<{ content: string; updatedAt: string }>("/resume", "PUT", { content: text });
      setSaved(r.content); setAt(r.updatedAt);
      router.refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="rise text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">Менин <span className="grad-text">резюмем</span></h1>
        <p className="text-sm text-muted">AI ар бир вакансияны ушул текст менен салыштырат жана каттарды ушул фактылар менен гана жазат.</p>
      </header>
      {welcome && !saved && (
        <div className="rise flex items-start gap-3 rounded-2xl border border-amber/30 bg-amber/10 p-4 text-sm">
          <Spark size={18} className="mt-0.5 shrink-0 text-amber" />
          <span>Кош келиңиз! Биринчи кадам: резюмеңизди текст түрүндө чаптаңыз. Андан кийин вакансия кошсоңуз, дал келүү дароо эсептелет.</span>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="glass rise flex flex-col gap-3 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={20} maxLength={30000} className="field min-h-[420px] resize-y font-mono text-[13px] leading-relaxed" placeholder={TEMPLATE} aria-label="Резюменин тексти" />
          {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-[13px] text-rose">{err}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">{dirty ? "Сакталбаган өзгөрүүлөр бар" : at ? `Сакталды ${ago(at)}` : "Азырынча бош"}</span>
            <div className="flex gap-2">
              {!text && <button onClick={() => setText(TEMPLATE)} className="rounded-xl border border-line-2 px-4 py-2.5 text-[13px] font-semibold">Үлгү коюу</button>}
              <button onClick={save} disabled={busy || !dirty} className="btn-primary flex h-11 items-center gap-2 rounded-xl px-5 text-sm">{busy ? "Сакталууда…" : dirty ? "Сактоо" : <><Check size={16} /> Сакталган</>}</button>
            </div>
          </div>
        </div>
        <aside className="flex flex-col gap-4">
          <div className="glass rise flex flex-col gap-3 rounded-[22px] p-5" style={{ animationDelay: "120ms" }}>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold"><Doc size={16} /> Толуктук</h2>
            <div className="flex items-end gap-2"><span className="text-4xl font-extrabold tracking-tight">{score}</span><span className="pb-1.5 text-sm text-muted">/ 100</span></div>
            <span className="h-2 overflow-hidden rounded-full bg-panel"><span className="block h-full rounded-full bg-gradient-to-r from-[#ffc56b] via-coral to-pink transition-[width] duration-700" style={{ width: `${score}%` }} /></span>
            <ul className="flex flex-col gap-1.5 text-[13px] text-muted">
              <li className={words >= 180 ? "text-mint" : ""}>{words >= 180 ? "✓" : "○"} Көлөмү: {words} сөз (180+)</li>
              <li className={found.length >= 8 ? "text-mint" : ""}>{found.length >= 8 ? "✓" : "○"} Технологиялар: {found.length} (8+)</li>
              <li className={/\d/.test(text) ? "text-mint" : ""}>{/\d/.test(text) ? "✓" : "○"} Сандар менен натыйжалар</li>
            </ul>
          </div>
          <div className="glass rise flex flex-col gap-3 rounded-[22px] p-5" style={{ animationDelay: "180ms" }}>
            <h2 className="text-[15px] font-semibold">Табылган стек</h2>
            {found.length ? (
              <div className="flex flex-wrap gap-1.5">{found.map((s) => <span key={s} className="rounded-full border border-mint/30 bg-mint/10 px-2.5 py-1 text-xs font-semibold text-mint">{s}</span>)}</div>
            ) : <p className="text-[13px] text-muted">Текстке технологияларды жазсаңыз, бул жерде пайда болот.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
