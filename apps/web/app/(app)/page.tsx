import NextLink from "next/link";
import { Funnel, Goal, Heatmap, Insight, Upcoming } from "@/components/dash/Bento";
import { Kanban } from "@/components/dash/Kanban";
import { Plus } from "@/components/icons";
import { longDate } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { getDict } from "@/lib/lang-server";
import { api } from "@/lib/server";
import type { AppCard, Me, Overview } from "@/lib/types";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.board };
}

function headline(o: Overview, d: Dict) {
  const day = 86_400_000;
  const soon = o.upcoming.find((u) => new Date(u.at).getTime() - Date.now() < 2 * day);
  if (soon?.stage === "interview") return d.dash.hInterview;
  if (o.byStage.offer > 0) return d.dash.hOffer;
  if (o.sentThisWeek >= o.weeklyGoal) return d.dash.hGoal;
  if (o.total === 0) return d.dash.hFirst;
  return d.dash.hLeft(o.weeklyGoal - o.sentThisWeek);
}

export default async function Dashboard() {
  const { d, lang } = await getDict();
  const [me, o, apps] = await Promise.all([api<Me>("/auth/me"), api<Overview>("/stats/overview"), api<AppCard[]>("/applications")]);
  const first = me.name.split(" ")[0];
  return (
    <div className="flex flex-col gap-[18px]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2 font-mono text-xs text-muted">
            <span className="pulse size-[7px] rounded-full bg-mint shadow-[0_0_10px_#4ade80]" />
            {longDate(lang)} · {d.dash.saved(o.byStage.saved)}
          </span>
          <h1 className="rise text-[30px] font-extrabold leading-[1.08] tracking-[-0.04em] sm:text-[40px]">
            {d.dash.hello(first)} <span className="grad-text">{headline(o, d)}</span>
          </h1>
        </div>
        <NextLink href="/applications/new" className="spin-border hidden self-start rounded-[13px] p-[1.5px] sm:inline-flex sm:self-auto">
          <span className="btn-primary flex h-[41px] items-center gap-2 rounded-xl px-4 text-sm"><Plus size={17} /> {d.nav.add}</span>
        </NextLink>
      </header>

      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
        <Funnel o={o} d={d} lang={lang} />
        <Insight o={o} apps={apps} d={d} lang={lang} />
        <Goal o={o} d={d} lang={lang} />
      </section>
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
        <Heatmap o={o} d={d} lang={lang} />
        <Upcoming o={o} d={d} lang={lang} />
      </section>
      <Kanban initial={apps} />
    </div>
  );
}
