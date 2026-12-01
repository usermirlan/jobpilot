"use client";
import { ScanLoader, WritingLoader } from "./AiLoaders";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { initials, logoBg, matchTone } from "@/lib/format";
import { LANG_NAME } from "@/lib/i18n";
import { STAGES, STAGE_COLOR, type AppFull, type Letter, type RequirementCheck, type Stage } from "@/lib/types";
import { useI18n } from "./I18n";
import { Arrow, Back, Chat, Check, Copy, Half, Link, Refresh, Spark, Trash, X } from "./icons";

const LANGS = (["ky", "ru", "en"] as const).map((k) => ({ k, label: LANG_NAME[k] }));
const TONES = ["formal", "friendly", "short"] as const;
const REQ_META: Record<RequirementCheck["status"], { icon: typeof Check; color: string; bg: string }> = {
  match: { icon: Check, color: "#4ade80", bg: "rgba(74,222,128,.12)" },
  partial: { icon: Half, color: "#ffb547", bg: "rgba(255,181,71,.12)" },
  missing: { icon: X, color: "#f87171", bg: "rgba(248,113,113,.12)" },
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function MatchRing({ value }: { value: number }) {
  const { d } = useI18n();
  const C = 2 * Math.PI * 52;
  const tone = matchTone(value);
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(value), 80); return () => clearTimeout(t); }, [value]);
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={d.detail.matchAria(value)} className="shrink-0">
      <defs><linearGradient id="mr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={tone.color} /><stop offset="1" stopColor="#e879f9" /></linearGradient></defs>
      <circle cx="66" cy="66" r="52" fill="none" stroke="var(--line)" strokeWidth="11" />
      <circle cx="66" cy="66" r="52" fill="none" stroke="url(#mr)" strokeWidth="11" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - shown / 100)} transform="rotate(-90 66 66)" style={{ transition: "stroke-dashoffset 1.3s cubic-bezier(.2,.75,.2,1)", filter: `drop-shadow(0 0 8px ${tone.color}66)` }} />
      <text x="66" y="70" textAnchor="middle" fill="var(--ink)" style={{ font: "800 32px var(--font-sans)" }}>{value}<tspan style={{ font: "700 16px var(--font-sans)" }} fill="var(--muted)">%</tspan></text>
      <text x="66" y="90" textAnchor="middle" fill="var(--muted)" style={{ font: "500 11px var(--font-sans)" }}>{d.detail.matches}</text>
    </svg>
  );
}

export function AppDetail({ initial }: { initial: AppFull }) {
  const router = useRouter();
  const { d, lang: uiLang } = useI18n();
  const t = d.detail;
  const [app, setApp] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lang, setLang] = useState<Letter["lang"]>(uiLang);
  const [tone, setTone] = useState<string>("formal");
  const [letter, setLetter] = useState<Letter | null>(initial.letters[0] ?? null);
  const [draft, setDraft] = useState(initial.letters[0]?.content ?? "");
  const [copied, setCopied] = useState(false);
  const [next, setNext] = useState({ at: toLocalInput(initial.nextActionAt), label: initial.nextActionLabel ?? "" });
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [saved, setSaved] = useState<string | null>(null);
  const [showDesc, setShowDesc] = useState(false);

  const flash = (k: string) => { setSaved(k); setTimeout(() => setSaved((s) => (s === k ? null : s)), 1800); };
  async function run<T>(key: string, fn: () => Promise<T>) {
    setBusy(key); setErr(null);
    try { return await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  const patch = (body: Record<string, unknown>, key: string) =>
    run(key, async () => {
      const a = await call<AppFull>(`/applications/${app.id}`, "PATCH", body);
      setApp((x) => ({ ...x, ...a }));
      flash(key);
      router.refresh();
    });

  const analyze = () => run("analyze", async () => {
    const a = await call<AppFull>(`/applications/${app.id}/analyze`, "POST");
    setApp((x) => ({ ...x, ...a }));
  });

  const write = () => run("letter", async () => {
    const l = await call<Letter>(`/applications/${app.id}/letters`, "POST", { lang, tone });
    setLetter(l); setDraft(l.content);
    setApp((x) => ({ ...x, letters: [l, ...x.letters] }));
  });

  const remove = () => {
    if (!confirm(t.confirmDelete(app.company))) return;
    run("delete", async () => { await call(`/applications/${app.id}`, "DELETE"); router.replace("/"); router.refresh(); });
  };

  const copy = async () => { await navigator.clipboard.writeText(draft); setCopied(true); setTimeout(() => setCopied(false), 1600); };
  const a = app.analysis;
  const counts = a ? { match: 0, partial: 0, missing: 0, ...Object.fromEntries((["match", "partial", "missing"] as const).map((s) => [s, a.requirements.filter((r) => r.status === s).length])) } : null;

  return (
    <div className="flex flex-col gap-5">
      <NextLink href="/" className="flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink"><Back size={16} /> {t.back}</NextLink>

      <header className="glass rise flex flex-col gap-5 rounded-[22px] p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-[#0b0d12] shadow-[inset_0_1px_0_rgba(255,255,255,.5),0_10px_30px_rgba(0,0,0,.2)]" style={{ background: logoBg(app.company) }}>{initials(app.company)}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] sm:text-3xl">{app.role}</h1>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <strong className="font-semibold text-ink-2">{app.company}</strong>
              {[app.mode, app.location, app.salary].filter(Boolean).map((x) => <span key={x} className="rounded-full border border-line px-2.5 py-0.5">{x}</span>)}
              {app.url && <a href={app.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-amber hover:underline"><Link size={14} /> {t.vacancy}</a>}
            </div>
          </div>
          <button onClick={remove} disabled={!!busy} aria-label={t.delete} className="grid size-10 shrink-0 place-items-center rounded-xl border border-line-2 text-muted transition hover:border-rose/50 hover:text-rose"><Trash size={17} /></button>
        </div>
        <div role="radiogroup" aria-label={t.stage} className="scroll-x -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {STAGES.map((s: Stage) => {
            const on = app.stage === s;
            return (
              <button key={s} role="radio" aria-checked={on} disabled={busy === "stage"} onClick={() => !on && patch({ stage: s }, "stage")}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition ${on ? "text-ink" : "border-line text-muted hover:text-ink"}`}
                style={on ? { borderColor: STAGE_COLOR[s], background: `color-mix(in srgb, ${STAGE_COLOR[s]} 14%, transparent)` } : undefined}>
                <span className="size-2 rounded-full" style={{ background: STAGE_COLOR[s], boxShadow: on ? `0 0 10px ${STAGE_COLOR[s]}` : undefined }} />
                {d.stage[s]}
              </button>
            );
          })}
        </div>
      </header>

      {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2.5 text-[13px] text-rose">{err}</p>}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* analysis */}
        <section className="glass rise flex flex-col gap-5 rounded-[22px] p-5 sm:p-6 lg:col-span-7" style={{ animationDelay: "60ms" }} aria-labelledby="an-h">
          <div className="flex items-center justify-between gap-3">
            <h2 id="an-h" className="text-[15px] font-semibold">{t.ai}</h2>
            {a && <button onClick={analyze} disabled={!!busy} className="flex items-center gap-1.5 rounded-lg border border-line-2 px-2.5 py-1.5 text-xs font-semibold text-ink-2 hover:text-ink"><Refresh size={14} className={busy === "analyze" ? "animate-spin" : ""} /> {t.reanalyze}</button>}
          </div>
          {busy === "analyze" ? (
            <ScanLoader labels={d.loader.scan} chips={a?.requirements.map((r) => r.name.split(/[\s,(/]/)[0]).filter((x) => x.length > 1 && x.length < 14)} />
          ) : !a ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-2 px-6 py-10 text-center">
              <Spark size={28} className="text-pink" />
              <p className="max-w-sm text-sm text-muted">{app.description.trim().length > 40 ? t.notAnalyzed : t.needText}</p>
              {app.description.trim().length > 40 && <button onClick={analyze} disabled={!!busy} className="btn-primary h-11 rounded-xl px-5 text-sm">{busy === "analyze" ? t.analyzing : t.analyze}</button>}
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                <MatchRing value={a.match} />
                <div className="flex flex-col gap-3">
                  <p className="text-[17px] font-semibold leading-snug">{a.summary}</p>
                  {counts && (
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      {(["match", "partial", "missing"] as const).map((s) => <span key={s} className="rounded-full px-2.5 py-1" style={{ color: REQ_META[s].color, background: REQ_META[s].bg }}>{counts[s]} {t.status[s]}</span>)}
                    </div>
                  )}
                </div>
              </div>
              <ul className="flex flex-col gap-2">
                {a.requirements.map((r, i) => {
                  const m = REQ_META[r.status];
                  const Icon = m.icon;
                  return (
                    <li key={r.name + i} className="rise flex items-start gap-3 rounded-xl border border-line bg-panel/60 p-3" style={{ animationDelay: `${120 + i * 50}ms` }}>
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg" style={{ color: m.color, background: m.bg }}><Icon size={15} /></span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-sm font-semibold">{r.name}</strong>
                        <span className="text-[13px] leading-relaxed text-muted">{r.proof}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {a.tips.length > 0 && (
                <div className="flex flex-col gap-2 rounded-2xl border border-pink/25 bg-pink/[.06] p-4">
                  <span className="flex items-center gap-2 text-xs font-bold tracking-[.08em] text-[#e9a5f5] light:text-[#a21caf]"><Spark size={14} /> {t.tips}</span>
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-ink-2">{a.tips.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              )}
            </>
          )}
          <div className="border-t border-line pt-4">
            <button onClick={() => setShowDesc((v) => !v)} aria-expanded={showDesc} className="text-[13px] font-semibold text-muted hover:text-ink">{showDesc ? t.hideDesc : t.showDesc}</button>
            {showDesc && (
              <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget).get("description") as string; patch({ description: d }, "desc").then(() => { if (d.trim().length > 40) return analyze(); }); }}>
                <textarea name="description" defaultValue={app.description} rows={10} maxLength={20000} className="field resize-y leading-relaxed" />
                <button disabled={!!busy} className="self-end rounded-xl border border-line-2 px-4 py-2 text-[13px] font-semibold hover:border-amber/50">{saved === "desc" ? t.saved : t.saveReanalyze}</button>
              </form>
            )}
          </div>
        </section>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* cover letter */}
          <section className="spin-border rise rounded-[22px] p-[1.5px]" style={{ animationDelay: "120ms" }} aria-labelledby="cl-h">
            <div className="ai-panel flex flex-col gap-4 rounded-[21px] p-5 sm:p-6">
              <h2 id="cl-h" className="flex items-center gap-2 text-[15px] font-semibold"><Spark size={16} className="text-pink" /> {t.letter}</h2>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-panel p-1" role="radiogroup" aria-label={t.langAria}>
                {LANGS.map((l) => (
                  <button key={l.k} role="radio" aria-checked={lang === l.k} onClick={() => setLang(l.k)} className={`rounded-lg py-2 text-[13px] font-semibold transition ${lang === l.k ? "bg-solid text-ink shadow-[0_2px_10px_rgba(0,0,0,.15)]" : "text-muted hover:text-ink"}`}>{l.label}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t.toneAria}>
                {TONES.map((k) => (
                  <button key={k} role="radio" aria-checked={tone === k} onClick={() => setTone(k)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${tone === k ? "border-amber/60 bg-amber/10 text-ink" : "border-line text-muted"}`}>{t.tones[k]}</button>
                ))}
              </div>
              <button onClick={write} disabled={!!busy} className="btn-primary flex h-11 items-center justify-center gap-2 rounded-xl text-sm">
                <Spark size={16} /> {busy === "letter" ? t.writing : letter ? t.writeNew : t.write}
              </button>
              {busy === "letter" && <WritingLoader labels={d.loader.letter} />}
              {letter && busy !== "letter" && (
                <div className="flex flex-col gap-2">
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={12} className="field resize-y text-[13.5px] leading-relaxed" aria-label={t.letterAria} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase text-muted">{letter.lang} · {t.words(draft.split(/\s+/).filter(Boolean).length)}</span>
                    <button onClick={copy} className="flex items-center gap-1.5 rounded-lg border border-line-2 px-3 py-1.5 text-xs font-semibold hover:border-amber/50">{copied ? <><Check size={14} className="text-mint" /> {t.copied}</> : <><Copy size={14} /> {t.copy}</>}</button>
                  </div>
                  {app.letters.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-muted">
                      {t.previous}
                      {app.letters.slice(0, 6).map((l, i) => (
                        <button key={l.id} onClick={() => { setLetter(l); setDraft(l.content); }} className={`rounded-md border px-2 py-0.5 font-mono uppercase ${letter.id === l.id ? "border-amber/60 text-ink" : "border-line"}`}>{l.lang}{app.letters.length - i}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* interview prep */}
          <NextLink href={`/applications/${app.id}/interview`} className="lift glass rise flex items-center gap-4 rounded-[22px] p-5" style={{ animationDelay: "150ms" }}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet/15 text-violet"><Chat size={20} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <strong className="text-[15px] font-semibold">{t.prepTitle}</strong>
              <span className="text-[13px] text-muted">{t.prepText}</span>
            </span>
            <Arrow size={18} className="shrink-0 text-amber" />
          </NextLink>

          {/* next step */}
          <section className="glass rise flex flex-col gap-3 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "180ms" }} aria-labelledby="nx-h">
            <h2 id="nx-h" className="text-[15px] font-semibold">{t.next}</h2>
            <form className="flex flex-col gap-2.5" onSubmit={(e) => { e.preventDefault(); patch({ nextActionAt: next.at ? new Date(next.at).toISOString() : null, nextActionLabel: next.label.trim() || null }, "next"); }}>
              <input value={next.label} onChange={(e) => setNext((n) => ({ ...n, label: e.target.value }))} maxLength={160} className="field" placeholder={t.nextPh} aria-label={t.nextWhat} />
              <div className="flex gap-2">
                <input type="datetime-local" value={next.at} onChange={(e) => setNext((n) => ({ ...n, at: e.target.value }))} className="field flex-1" aria-label={t.nextWhen} />
                <button disabled={!!busy} className="shrink-0 rounded-xl border border-line-2 px-4 text-[13px] font-semibold hover:border-amber/50">{saved === "next" ? "✓" : t.save}</button>
              </div>
              {app.nextActionAt && <button type="button" onClick={() => { setNext({ at: "", label: "" }); patch({ nextActionAt: null, nextActionLabel: null }, "next"); }} className="self-start text-xs text-muted hover:text-rose">{t.clear}</button>}
            </form>
          </section>

          {/* notes */}
          <section className="glass rise flex flex-col gap-3 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "240ms" }}>
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">{t.notes}</h2>
              {saved === "notes" && <span className="text-xs text-mint">{t.notesSaved}</span>}
            </div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (app.notes ?? "") && patch({ notes }, "notes")} rows={4} maxLength={5000} className="field resize-y leading-relaxed" placeholder={t.notesPh} aria-label={t.notes} />
          </section>
        </div>
      </div>
    </div>
  );
}
