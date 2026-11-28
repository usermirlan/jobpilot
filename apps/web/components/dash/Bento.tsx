import NextLink from "next/link";
import type { AppCard, Overview } from "@/lib/types";
import { STAGE_META } from "@/lib/types";
import { WEEKDAYS, whenLabel } from "@/lib/format";
import { Arrow, Flame, Spark } from "../icons";

const FUNNEL = {
  applied: { label: "Жөнөтүлдү", bg: "linear-gradient(90deg,#ffc56b,#ff7a4d)", glow: "rgba(255,122,77,.35)" },
  responded: { label: "Жооп келди", bg: "linear-gradient(90deg,#f0abfc,#c084fc)", glow: "rgba(192,132,252,.3)" },
  interview: { label: "Маек", bg: "linear-gradient(90deg,#a5b4fc,#60a5fa)", glow: "rgba(96,165,250,.3)" },
  offer: { label: "Офер", bg: "linear-gradient(90deg,#86efac,#22c55e)", glow: "rgba(74,222,128,.35)" },
} as const;

export function Funnel({ o }: { o: Overview }) {
  const max = Math.max(1, o.funnel[0].value);
  return (
    <div className="glass rise flex flex-col gap-[18px] rounded-[22px] p-5 sm:p-[22px] md:col-span-6 xl:col-span-5" style={{ animationDelay: "60ms" }}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold">Издөө воронкасы</h2>
        <span className="font-mono text-xs text-muted">{o.total} арыз</span>
      </div>
      <div className="flex flex-col gap-3">
        {o.funnel.map((f, i) => {
          const m = FUNNEL[f.key];
          const w = f.value ? Math.max(14, (f.value / max) * 100) : 0;
          return (
            <div key={f.key} className="grid grid-cols-[86px_minmax(0,1fr)_46px] items-center gap-3">
              <span className="text-[13px] text-ink-2">{m.label}</span>
              <span className="relative h-[30px] overflow-hidden rounded-[9px] bg-panel">
                <span className="grow absolute inset-y-0 left-0 rounded-[9px]" style={{ width: `${w}%`, background: m.bg, boxShadow: `0 0 24px ${m.glow}`, animationDelay: `${200 + i * 120}ms` }} />
                <span className={`absolute inset-y-0 left-3 flex items-center font-mono text-sm font-bold ${f.value ? "text-[#0b0d12]" : "text-muted"}`}>{f.value}</span>
              </span>
              <span className="text-right font-mono text-xs text-muted">{i === 0 ? "" : `${f.rate}%`}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-2.5 gap-y-1 border-t border-line pt-3.5 text-[13px] text-muted">
        <span>Жооп алуу деңгээли <strong className="text-ink">{o.responseRate}%</strong></span>
        <span className="text-faint">·</span>
        <span>Офер: <strong className="text-ink">{o.byStage.offer}</strong></span>
      </div>
    </div>
  );
}

export function Insight({ o, apps }: { o: Overview; apps: AppCard[] }) {
  let text = "Резюмеңди толук жаз: долбоорлор, технологиялар жана сандар. AI талдоо ошончолук так болот.";
  let href = "/resume";
  let cta = "Резюмени ачуу";
  const fu = [...o.followUps].sort((a, b) => b.days - a.days)[0];
  const soon = o.upcoming.find((u) => u.stage === "interview");
  const best = apps.filter((a) => a.stage === "saved" && (a.match ?? 0) >= 60).sort((a, b) => (b.match ?? 0) - (a.match ?? 0))[0];
  if (soon) {
    text = `${soon.company} менен маек ${whenLabel(soon.at).toLowerCase()}. Вакансия боюнча суроолорго машыгып, "жарым-жартылай" деген талаптарга мисал даярда.`;
    href = `/applications/${soon.id}/interview`;
    cta = "Маекке даярдануу";
  } else if (fu) {
    text = `${fu.company} ${fu.days} күндөн бери жооп бере элек. Кыска эскертүү кат жөнөт: кызыгууңду кайра билдирип, бир жаңы далил кош.`;
    href = `/applications/${fu.id}`;
    cta = "Кат жазуу";
  } else if (best) {
    text = `${best.company} вакансиясы ${best.match}% дал келет, бирок дагы эле сакталган бойдон турат. Арызды бүгүн жөнөт.`;
    href = `/applications/${best.id}`;
    cta = "Арызды ачуу";
  }
  return (
    <div className="spin-border rise rounded-[22px] p-[1.5px] md:col-span-6 xl:col-span-4" style={{ animationDelay: "120ms" }}>
      <div className="ai-panel flex h-full flex-col gap-3.5 rounded-[21px] p-5 sm:p-[22px]">
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-pink/30 bg-pink/10 px-2.5 py-1.5 text-xs font-bold tracking-[.08em] text-[#e9a5f5] light:text-[#a21caf]">
          <Spark size={14} /> AI КЕҢЕШ
        </span>
        <p className="shimmer text-[18px] font-semibold leading-[1.45] tracking-[-0.01em]">{text}</p>
        <div className="mt-auto pt-1">
          <NextLink href={href} className="inline-flex items-center gap-2 rounded-[10px] px-3.5 py-2.5 text-[13px] font-bold" style={{ background: "var(--chip)", color: "var(--chip-ink)" }}>
            {cta} <Arrow size={15} />
          </NextLink>
        </div>
      </div>
    </div>
  );
}

export function Goal({ o }: { o: Overview }) {
  const pct = Math.min(1, o.sentThisWeek / Math.max(1, o.weeklyGoal));
  const C = 2 * Math.PI * 60;
  return (
    <div className="glass rise flex flex-col items-center gap-3 rounded-[22px] p-5 text-center sm:p-[22px] md:col-span-12 xl:col-span-3" style={{ animationDelay: "180ms" }}>
      <h2 className="self-stretch text-left text-[15px] font-semibold">Апталык максат</h2>
      <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label={`${o.sentThisWeek} / ${o.weeklyGoal} арыз`}>
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd28a" /><stop offset=".5" stopColor="#ff7a4d" /><stop offset="1" stopColor="#e879f9" /></linearGradient>
        </defs>
        <circle cx="75" cy="75" r="60" fill="none" stroke="var(--line)" strokeWidth="12" />
        <circle cx="75" cy="75" r="60" fill="none" stroke="url(#ring)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 75 75)" style={{ filter: "drop-shadow(0 0 8px rgba(255,122,77,.45))", transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.75,.2,1)" }} />
        <text x="75" y="76" textAnchor="middle" fill="var(--ink)" style={{ font: "800 34px var(--font-sans)" }}>{o.sentThisWeek}<tspan fill="var(--muted)" style={{ font: "600 18px var(--font-sans)" }}>/{o.weeklyGoal}</tspan></text>
        <text x="75" y="98" textAnchor="middle" fill="var(--muted)" style={{ font: "500 12px var(--font-sans)" }}>бул жумада</text>
      </svg>
      <span className="flex items-center gap-1.5 text-[13px] font-semibold text-amber"><Flame size={16} /> {o.streak} күн катары</span>
    </div>
  );
}

function heatColor(n: number) {
  if (n < 0) return { background: "transparent", outline: "1px dashed var(--line)" };
  if (n === 0) return { background: "var(--heat-0)" };
  if (n <= 2) return { background: "rgba(255,122,77,.32)" };
  if (n <= 4) return { background: "rgba(255,122,77,.62)" };
  return { background: "#ff7a4d", boxShadow: "0 0 10px rgba(255,122,77,.55)" };
}

export function Heatmap({ o }: { o: Overview }) {
  const days = o.heatmap.flat().filter((d) => d.count > 0);
  const total = days.reduce((a, d) => a + d.count, 0);
  const byDow = Array(7).fill(0);
  for (const d of days) byDow[new Date(d.date + "T12:00:00Z").getUTCDay()] += d.count;
  const top = total ? WEEKDAYS[byDow.indexOf(Math.max(...byDow))] : "—";
  return (
    <div className="glass rise flex flex-col gap-3.5 rounded-[22px] p-5 sm:p-[22px] md:col-span-12 xl:col-span-8" style={{ animationDelay: "240ms" }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold">Активдүүлүк</h2>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          аз {[0, 1, 3, 5].map((n) => <span key={n} className="size-[11px] rounded-[3px]" style={heatColor(n)} />)} көп
        </span>
      </div>
      <div className="grid grid-cols-12 gap-[5px] sm:grid-cols-24">
        {o.heatmap.map((w, wi) => (
          <div key={wi} className={`grid grid-rows-7 gap-[5px] ${wi < 12 ? "hidden sm:grid" : ""}`}>
            {w.map((d) => (
              <span key={d.date} title={d.count >= 0 ? `${d.date}: ${d.count} аракет` : undefined} className="block aspect-square rounded-[4px]" style={heatColor(d.count)} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted">
        <span><strong className="font-mono text-lg text-ink">{total}</strong> аракет</span>
        <span><strong className="font-mono text-lg text-ink">24</strong> апта</span>
        <span><strong className="font-mono text-lg text-ink">{top}</strong> эң активдүү күн</span>
      </div>
    </div>
  );
}

export function Upcoming({ o }: { o: Overview }) {
  return (
    <div className="glass rise flex flex-col gap-3.5 rounded-[22px] p-5 sm:p-[22px] md:col-span-12 xl:col-span-4" style={{ animationDelay: "300ms" }}>
      <h2 className="text-[15px] font-semibold">Жакында</h2>
      {o.upcoming.length === 0 ? (
        <p className="text-[13px] leading-relaxed text-muted">Пландалган иш жок. Арыздын барагында "кийинки кадам" кошсоңуз, бул жерде чыгат.</p>
      ) : (
        <ol className="relative flex flex-col gap-4 pl-5">
          <span aria-hidden className="absolute bottom-1.5 left-[5px] top-1.5 w-0.5 bg-gradient-to-b from-coral via-violet to-transparent" />
          {o.upcoming.map((u) => {
            const color = STAGE_META[u.stage].color;
            return (
              <li key={u.id} className="relative">
                <span aria-hidden className="absolute -left-5 top-1 size-3 rounded-full" style={{ background: color, boxShadow: `0 0 0 4px color-mix(in srgb, ${color} 18%, transparent), 0 0 12px ${color}` }} />
                <NextLink href={`/applications/${u.id}`} className="group flex flex-col gap-0.5">
                  <span className="font-mono text-xs" style={{ color }}>{whenLabel(u.at)}</span>
                  <strong className="text-sm font-semibold group-hover:underline">{u.label ?? STAGE_META[u.stage].label} · {u.company}</strong>
                  <span className="text-[13px] text-muted">{u.role}</span>
                </NextLink>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
