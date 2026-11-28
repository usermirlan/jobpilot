"use client";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { call } from "@/lib/client";
import { ago, initials, logoBg, matchTone } from "@/lib/format";
import { STAGES, STAGE_COLOR, type AppCard, type Stage } from "@/lib/types";
import { useI18n } from "../I18n";
import { Clock, Plus, Search } from "../icons";

type Filter = "all" | "remote" | "strong";

function Card({ a, onDragStart }: { a: AppCard; onDragStart?: (id: string) => void }) {
  const { d, lang } = useI18n();
  const tone = matchTone(a.match);
  return (
    <NextLink
      href={`/applications/${a.id}`}
      draggable={!!onDragStart}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", a.id); e.dataTransfer.effectAllowed = "move"; onDragStart?.(a.id); }}
      className="lift glass-card flex flex-col gap-3 rounded-[14px] p-3.5 outline-none focus-visible:ring-2 focus-visible:ring-amber"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] text-xs font-extrabold text-[#0b0d12] shadow-[inset_0_1px_0_rgba(255,255,255,.5)]" style={{ background: logoBg(a.company) }}>
          {initials(a.company)}
        </span>
        <span className="flex min-w-0 flex-col">
          <strong className="line-clamp-2 text-sm font-semibold leading-snug">{a.role}</strong>
          <span className="truncate text-xs text-muted">{a.company}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
        {a.match != null && <span className="rounded-full px-2 py-1 font-mono" style={{ color: tone.color, background: tone.bg }}>{a.match}%</span>}
        {a.mode && <span className="rounded-full border border-line px-2 py-1 text-ink-2">{a.mode}</span>}
        {a.salary && <span className="rounded-full border border-line px-2 py-1 text-ink-2">{a.salary}</span>}
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="shrink-0">{a.appliedAt ? d.board.sent(ago(a.appliedAt, lang)) : d.board.added(ago(a.createdAt, lang))}</span>
        {a.nextActionAt && <span className="flex min-w-0 items-center gap-1 text-amber"><Clock size={12} className="shrink-0" /><span className="truncate">{a.nextActionLabel ?? d.board.task}</span></span>}
      </div>
    </NextLink>
  );
}

export function Kanban({ initial }: { initial: AppCard[] }) {
  const router = useRouter();
  const { d } = useI18n();
  const [apps, setApps] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [over, setOver] = useState<Stage | null>(null);
  const [tab, setTab] = useState<Stage>(() => (initial.some((a) => a.stage === "applied") ? "applied" : "saved"));
  const [err, setErr] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  useEffect(() => setApps(initial), [initial]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return apps.filter((a) =>
      (!s || a.company.toLowerCase().includes(s) || a.role.toLowerCase().includes(s)) &&
      (filter !== "remote" || /remote|удал/i.test(a.mode ?? "")) &&
      (filter !== "strong" || (a.match ?? 0) >= 75));
  }, [apps, q, filter]);

  const byStage = useMemo(() => {
    const m = Object.fromEntries(STAGES.map((s) => [s, [] as AppCard[]])) as Record<Stage, AppCard[]>;
    for (const a of shown) m[a.stage].push(a);
    return m;
  }, [shown]);

  async function move(id: string, stage: Stage) {
    const prev = apps;
    const cur = apps.find((a) => a.id === id);
    if (!cur || cur.stage === stage) return;
    setApps((xs) => xs.map((a) => (a.id === id ? { ...a, stage, appliedAt: a.appliedAt ?? (stage !== "saved" ? new Date().toISOString() : null) } : a)));
    try {
      await call(`/applications/${id}`, "PATCH", { stage });
      startTransition(() => router.refresh());
    } catch (e) {
      setApps(prev);
      setErr((e as Error).message);
    }
  }

  const chip = (k: Filter, label: string) => (
    <button
      key={k}
      onClick={() => setFilter(k)}
      aria-pressed={filter === k}
      className={`shrink-0 rounded-full px-3 py-[7px] text-[13px] font-semibold transition ${filter === k ? "" : "border border-line-2 text-ink-2 hover:text-ink"}`}
      style={filter === k ? { background: "var(--chip)", color: "var(--chip-ink)" } : undefined}
    >
      {label}
    </button>
  );

  return (
    <section className="rise flex flex-col gap-3" style={{ animationDelay: "360ms" }} aria-labelledby="board-h">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="board-h" className="text-lg font-bold tracking-tight">{d.board.title}</h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative">
            <span className="sr-only">{d.board.search}</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.board.searchPh} className="field h-10 !py-0 pl-9 sm:w-60" />
          </label>
          <div className="scroll-x flex gap-1.5 overflow-x-auto">
            {chip("all", d.board.all(apps.length))}
            {chip("remote", d.board.remote)}
            {chip("strong", d.board.strong)}
          </div>
        </div>
      </div>
      {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-[13px] text-rose">{err}</p>}

      {apps.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 rounded-[22px] px-6 py-14 text-center">
          <p className="text-lg font-bold">{d.board.emptyTitle}</p>
          <p className="max-w-sm text-sm text-muted">{d.board.emptyText}</p>
          <NextLink href="/applications/new" className="btn-primary mt-2 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm"><Plus size={17} /> {d.nav.add}</NextLink>
        </div>
      ) : (
        <>
          {/* mobile: stage tabs + list */}
          <div className="md:hidden">
            <div className="scroll-x -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-3">
              {STAGES.map((s) => (
                <button key={s} onClick={() => setTab(s)} aria-pressed={tab === s} className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-semibold ${tab === s ? "border-amber/50 bg-amber/10 text-ink" : "border-line text-muted"}`}>
                  <span className="size-2 rounded-full" style={{ background: STAGE_COLOR[s] }} />
                  {d.stage[s]}
                  <span className="font-mono text-xs opacity-70">{byStage[s].length}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2.5">
              {byStage[tab].length ? byStage[tab].map((a) => <Card key={a.id} a={a} />) : <p className="rounded-2xl border border-dashed border-line-2 p-6 text-center text-sm text-muted">{d.board.noneInStage}</p>}
            </div>
          </div>

          {/* desktop: columns with drag & drop */}
          <div className="scroll-x hidden grid-cols-[repeat(6,minmax(220px,1fr))] gap-3 overflow-x-auto pb-1 md:grid">
            {STAGES.map((s) => (
              <div
                key={s}
                onDragOver={(e) => { e.preventDefault(); if (over !== s) setOver(s); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); }}
                className={`flex min-h-40 flex-col gap-2.5 rounded-[18px] border border-line bg-panel/50 p-2.5 transition ${over === s ? "drop-target" : ""} ${s === "rejected" ? "opacity-80" : ""}`}
              >
                <div className="flex items-center gap-2 px-1.5 py-1">
                  <span className="size-2 rounded-full" style={{ background: STAGE_COLOR[s], boxShadow: `0 0 10px ${STAGE_COLOR[s]}` }} />
                  <span className="text-sm font-semibold">{d.stage[s]}</span>
                  <span className="ml-auto font-mono text-xs text-muted">{byStage[s].length}</span>
                </div>
                {byStage[s].map((a) => <Card key={a.id} a={a} onDragStart={() => {}} />)}
                {byStage[s].length === 0 && <span className="grid flex-1 place-items-center rounded-xl border border-dashed border-line p-4 text-xs text-faint">{d.board.drop}</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
