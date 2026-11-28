import NextLink from "next/link";
import { Arrow, Chat } from "@/components/icons";
import { initials, logoBg, whenLabel } from "@/lib/format";
import { getDict } from "@/lib/lang-server";
import { api } from "@/lib/server";
import { STAGE_COLOR, type AppCard, type Question } from "@/lib/types";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.interview };
}

export default async function Page() {
  const { d, lang } = await getDict();
  const t = d.interview;
  const apps = await api<AppCard[]>("/applications");
  const active = apps.filter((a) => a.stage === "interview" || a.stage === "test" || a.stage === "applied");
  const withQs = await Promise.all(active.map(async (a) => ({ a, qs: await api<Question[]>(`/applications/${a.id}/questions`).catch(() => [] as Question[]) })));
  const order = { interview: 0, test: 1, applied: 2 } as Record<string, number>;
  withQs.sort((x, y) => order[x.a.stage] - order[y.a.stage] || (x.a.nextActionAt ?? "9").localeCompare(y.a.nextActionAt ?? "9"));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="rise text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{t.listTitleA}<span className="grad-text">{t.listTitleB}</span></h1>
        <p className="text-sm text-muted">{t.listSub}</p>
      </header>
      {withQs.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 rounded-[22px] px-6 py-14 text-center">
          <Chat size={30} className="text-pink" />
          <p className="text-lg font-bold">{t.listEmptyTitle}</p>
          <p className="max-w-sm text-sm text-muted">{t.listEmptyText}</p>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {withQs.map(({ a, qs }, i) => {
            const done = qs.filter((q) => q.feedback);
            const avg = done.length ? Math.round(done.reduce((s, q) => s + q.feedback!.score, 0) / done.length) : null;
            const pct = qs.length ? Math.round((done.length / qs.length) * 100) : 0;
            return (
              <NextLink key={a.id} href={`/applications/${a.id}/interview`} className="lift glass rise flex flex-col gap-4 rounded-[22px] p-5" style={{ animationDelay: `${i * 50}ms` }}>
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl text-sm font-extrabold text-[#0b0d12]" style={{ background: logoBg(a.company) }}>{initials(a.company)}</span>
                  <span className="flex min-w-0 flex-col">
                    <strong className="truncate text-[15px] font-semibold">{a.role}</strong>
                    <span className="truncate text-[13px] text-muted">{a.company}</span>
                  </span>
                  <span className="ml-auto shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: STAGE_COLOR[a.stage], background: `color-mix(in srgb, ${STAGE_COLOR[a.stage]} 14%, transparent)` }}>{d.stage[a.stage]}</span>
                </div>
                {a.nextActionAt && <span className="font-mono text-xs text-amber">{whenLabel(a.nextActionAt, lang)} · {a.nextActionLabel ?? t.nextDefault}</span>}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs text-muted"><span>{qs.length ? t.answers(done.length, qs.length) : t.noQuestions}</span>{avg !== null && <span>{t.avg(avg)}</span>}</div>
                  <span className="h-2 overflow-hidden rounded-full bg-panel"><span className="block h-full rounded-full bg-gradient-to-r from-[#ffc56b] via-coral to-pink" style={{ width: `${pct}%` }} /></span>
                </div>
                <span className="mt-auto flex items-center gap-1.5 text-[13px] font-semibold text-amber">{qs.length ? t.continue : t.start} <Arrow size={14} /></span>
              </NextLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
