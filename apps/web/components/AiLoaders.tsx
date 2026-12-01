"use client";

/*
 * JobPilot waiting animations. Each one shows what the AI is doing right now:
 *  - PlaneLoader:  page loading, a paper plane loops along its flight path (the "pilot")
 *  - WritingLoader: cover letter, lines of a letter get written by a glowing pen
 *  - ScanLoader:   vacancy analysis, a beam scans a résumé and requirement chips light up
 *  - QuestionsLoader: interview questions, question cards fan out one by one
 *  - GaugeLoader:  answer scoring, a gauge needle searches for the score
 * Pure SVG + CSS, colors from the theme (amber / coral / pink), respects reduced motion.
 */

import { useEffect, useState } from "react";

const CSS = `
.jp-l *{transform-box:fill-box}
@keyframes jp-fly{to{offset-distance:100%}}
@keyframes jp-dash{to{stroke-dashoffset:-40}}
@keyframes jp-scan{0%,100%{transform:translateY(0)}50%{transform:translateY(118px)}}
@keyframes jp-chip{0%,20%{opacity:.25}35%,80%{opacity:1}100%{opacity:.25}}
@keyframes jp-card{0%{opacity:0;transform:translateY(14px) rotate(0)}18%,78%{opacity:1;transform:translateY(0) rotate(var(--r))}100%{opacity:0;transform:translateY(-6px) rotate(var(--r))}}
@keyframes jp-needle{0%{transform:rotate(-80deg)}30%{transform:rotate(35deg)}45%{transform:rotate(5deg)}62%{transform:rotate(58deg)}80%{transform:rotate(22deg)}100%{transform:rotate(-80deg)}}
@keyframes jp-twinkle{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1)}}
@keyframes jp-fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.jp-l *{animation-duration:0s!important;animation-iteration-count:1!important}}
`;

function Style() {
  return <style>{CSS}</style>;
}

/** Rotating status line under a loader */
function Status({ lines, every = 2200 }: { lines: string[]; every?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (lines.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % lines.length), every);
    return () => clearInterval(t);
  }, [lines.length, every]);
  return (
    <p key={i} className="text-sm font-medium text-ink-2" style={{ animation: "jp-fade .45s ease both" }}>
      {lines[i]}
    </p>
  );
}

const LOOP = "M20 70 C 20 20, 90 20, 110 60 S 200 110, 200 60 S 140 0, 110 60 S 20 120, 20 70 Z";

export function PlaneLoader({ labels, slowHint }: { labels: string[]; slowHint?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" aria-live="polite" className="jp-l flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <Style />
      <svg width="240" height="140" viewBox="0 0 220 130" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="jp-g" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-amber)" />
            <stop offset=".55" stopColor="var(--color-coral)" />
            <stop offset="1" stopColor="var(--color-pink)" />
          </linearGradient>
        </defs>
        <path d={LOOP} stroke="var(--color-line-2, rgba(127,127,127,.25))" strokeWidth="1.2" strokeDasharray="3 7" style={{ animation: "jp-dash 1.6s linear infinite" }} />
        <path d={LOOP} stroke="url(#jp-g)" strokeWidth="2.2" strokeLinecap="round" pathLength={100} strokeDasharray="22 78" style={{ animation: "jp-trail 2.8s linear infinite" }} />
        <g style={{ offsetPath: `path("${LOOP}")`, offsetRotate: "auto", animation: "jp-fly 2.8s linear infinite" } as React.CSSProperties}>
          <path d="M-9 -7 L11 0 L-9 7 L-5 0 Z" fill="var(--color-amber)" />
          <path d="M-9 -7 L-5 0 L-1 0 Z" fill="var(--color-coral)" opacity=".85" />
        </g>
      </svg>
      <style>{`@keyframes jp-trail{from{stroke-dashoffset:22}to{stroke-dashoffset:-78}}`}</style>
      <Status lines={labels} />
      {slowHint && <p className={`max-w-xs text-xs text-muted transition-opacity duration-700 ${slow ? "opacity-100" : "opacity-0"}`}>{slowHint}</p>}
    </div>
  );
}

export function WritingLoader({ labels }: { labels: string[] }) {
  const lines = [88, 100, 76, 94, 58];
  const step = 0.9; // seconds per line
  const total = lines.length * step + 1.2;
  return (
    <div role="status" aria-live="polite" className="jp-l flex flex-col items-center gap-3 rounded-2xl border border-line bg-panel/60 px-5 py-6">
      <Style />
      <svg width="100%" height="120" viewBox="0 0 300 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true" className="max-w-[340px]">
        <defs>
          <linearGradient id="jp-w" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-amber)" />
            <stop offset="1" stopColor="var(--color-pink)" />
          </linearGradient>
        </defs>
        {lines.map((w, i) => {
          const len = (w / 100) * 260;
          return (
            <g key={i}>
              <rect x="20" y={14 + i * 20} width={len} height="5" rx="2.5" fill="currentColor" className="text-line-2" opacity=".5" />
              <rect x="20" y={14 + i * 20} width={len} height="5" rx="2.5" fill="url(#jp-w)" style={{ transformOrigin: "left center", animation: `jp-line${i} ${total}s linear infinite` }} />
            </g>
          );
        })}
        {/* pen nib following the line being written */}
        <g style={{ animation: `jp-penpath ${total}s linear infinite` }}>
          <circle r="4.5" fill="var(--color-amber)" />
          <circle r="10" fill="var(--color-amber)" opacity=".18" />
        </g>
        {[[250, 18], [60, 96], [200, 70]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 5}L${x + 1.4} ${y - 1.4}L${x + 5} ${y}L${x + 1.4} ${y + 1.4}L${x} ${y + 5}L${x - 1.4} ${y + 1.4}L${x - 5} ${y}L${x - 1.4} ${y - 1.4}Z`} fill="var(--color-pink)" style={{ animation: `jp-twinkle 1.8s ${i * 0.6}s ease-in-out infinite`, transformOrigin: "center" }} />
        ))}
      </svg>
      <style>{penKeyframes(lines, step, total)}</style>
      <Status lines={labels} />
    </div>
  );
}

// line grows during its own slot of the cycle, then all lines stay until the cycle restarts
function penKeyframes(lines: number[], step: number, total: number) {
  const pct = (s: number) => ((s / total) * 100).toFixed(2);
  let pen = "@keyframes jp-penpath{";
  lines.forEach((w, i) => {
    const y = 16.5 + i * 20;
    pen += `${pct(i * step)}%{transform:translate(20px,${y}px)}${pct((i + 1) * step - 0.01)}%{transform:translate(${20 + (w / 100) * 260}px,${y}px)}`;
  });
  pen += `${pct(lines.length * step)}%{transform:translate(20px,${16.5 + lines.length * 20}px);opacity:0}100%{opacity:0}}`;
  let line = "";
  lines.forEach((_, i) => {
    line += `@keyframes jp-line${i}{0%,${pct(i * step)}%{transform:scaleX(0);opacity:1}${pct((i + 1) * step)}%{transform:scaleX(1)}${pct(total - 0.4)}%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}`;
  });
  return pen + line;
}

export function ScanLoader({ labels, chips }: { labels: string[]; chips?: string[] }) {
  const tags = chips?.length ? chips.slice(0, 5) : ["React", "SQL", "English", "Git", "API"];
  return (
    <div role="status" aria-live="polite" className="jp-l flex flex-col items-center gap-4 rounded-2xl border border-line bg-panel/60 px-5 py-6">
      <Style />
      <div className="flex items-center gap-6">
        {/* résumé card being scanned */}
        <div className="relative h-[150px] w-[118px] overflow-hidden rounded-xl border border-line-2 bg-solid p-3">
          <div className="flex items-center gap-2">
            <span className="size-7 rounded-full bg-gradient-to-br from-amber to-pink opacity-80" />
            <span className="flex flex-col gap-1"><span className="h-1.5 w-12 rounded bg-ink/40" /><span className="h-1.5 w-8 rounded bg-ink/20" /></span>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">{[90, 70, 84, 60, 76, 50].map((w, i) => <span key={i} className="h-1.5 rounded bg-ink/15" style={{ width: `${w}%` }} />)}</div>
          <span className="absolute inset-x-0 top-2 h-6" style={{ background: "linear-gradient(180deg,transparent,color-mix(in srgb,var(--color-amber) 45%,transparent),transparent)", animation: "jp-scan 2.4s ease-in-out infinite" }} />
          <span className="absolute inset-x-0 top-5 h-px bg-amber" style={{ boxShadow: "0 0 10px var(--color-amber)", animation: "jp-scan 2.4s ease-in-out infinite" }} />
        </div>
        {/* requirement chips lighting up */}
        <div className="flex flex-col gap-2">
          {tags.map((c, i) => (
            <span key={c} className="flex items-center gap-2 rounded-full border border-line-2 px-2.5 py-1 font-mono text-[11px]" style={{ animation: `jp-chip 2.4s ${i * 0.42}s ease-in-out infinite` }}>
              <span className="size-1.5 rounded-full" style={{ background: i === 3 ? "var(--color-amber)" : "var(--color-mint)" }} />
              {c}
            </span>
          ))}
        </div>
      </div>
      <Status lines={labels} />
    </div>
  );
}

export function QuestionsLoader({ labels }: { labels: string[] }) {
  const cards = [
    { r: "-7deg", c: "var(--color-amber)" },
    { r: "4deg", c: "var(--color-coral)" },
    { r: "-2deg", c: "var(--color-pink)" },
  ];
  return (
    <div role="status" aria-live="polite" className="jp-l flex flex-col items-center gap-5">
      <Style />
      <div className="relative h-[110px] w-[180px]">
        {cards.map((k, i) => (
          <div key={i} className="absolute inset-x-4 rounded-2xl border border-line-2 bg-solid p-3 shadow-lg"
            style={{ top: i * 14, "--r": k.r, animation: `jp-card 3.6s ${i * 0.45}s cubic-bezier(.3,.7,.3,1) infinite both` } as React.CSSProperties}>
            <div className="flex items-center gap-2">
              <span className="grid size-6 place-items-center rounded-full text-xs font-bold text-black" style={{ background: k.c }}>?</span>
              <span className="flex flex-1 flex-col gap-1"><span className="h-1.5 w-[85%] rounded bg-ink/30" /><span className="h-1.5 w-1/2 rounded bg-ink/15" /></span>
            </div>
          </div>
        ))}
      </div>
      <Status lines={labels} />
    </div>
  );
}

export function GaugeLoader({ labels }: { labels: string[] }) {
  return (
    <div role="status" aria-live="polite" className="jp-l flex items-center gap-4 rounded-2xl border border-line bg-panel/60 px-4 py-3">
      <Style />
      <svg width="76" height="46" viewBox="0 0 76 46" aria-hidden="true">
        <defs>
          <linearGradient id="jp-ga" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-rose)" />
            <stop offset=".5" stopColor="var(--color-amber)" />
            <stop offset="1" stopColor="var(--color-mint)" />
          </linearGradient>
        </defs>
        <path d="M8 40 A30 30 0 0 1 68 40" fill="none" stroke="url(#jp-ga)" strokeWidth="6" strokeLinecap="round" />
        <g style={{ transformOrigin: "38px 40px", transformBox: "view-box", animation: "jp-needle 3s cubic-bezier(.45,0,.3,1) infinite" } as React.CSSProperties}>
          <line x1="38" y1="40" x2="38" y2="16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-ink" />
        </g>
        <circle cx="38" cy="40" r="4" className="fill-ink" />
      </svg>
      <Status lines={labels} />
    </div>
  );
}
