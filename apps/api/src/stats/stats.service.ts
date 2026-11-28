import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { DB, Db } from "../db/db.module";
import { applications, events, STAGES, users } from "../db/schema";

const DAY = 86_400_000;

function startOfWeek(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(x.getTime() - dow * DAY);
}

@Injectable()
export class StatsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async overview(userId: string, now = new Date()) {
    const user = await this.db.query.users.findFirst({ where: eq(users.id, userId) });
    const apps = await this.db
      .select({ stage: applications.stage, appliedAt: applications.appliedAt, id: applications.id, company: applications.company, role: applications.role,
        nextActionAt: applications.nextActionAt, nextActionLabel: applications.nextActionLabel, match: applications.match })
      .from(applications)
      .where(eq(applications.userId, userId));

    const byStage = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<(typeof STAGES)[number], number>;
    for (const a of apps) byStage[a.stage]++;

    // funnel counts "reached at least this stage"
    const reached = (stages: string[]) => apps.filter((a) => stages.includes(a.stage)).length;
    const sent = apps.filter((a) => a.appliedAt).length;
    const responded = reached(["interview", "test", "offer"]) + apps.filter((a) => a.stage === "rejected" && a.appliedAt).length;
    const interviews = reached(["interview", "test", "offer"]);
    const offers = reached(["offer"]);

    const weekStart = startOfWeek(now);
    const sentThisWeek = apps.filter((a) => a.appliedAt && a.appliedAt >= weekStart).length;

    // 24-week activity heatmap from events
    const from = new Date(weekStart.getTime() - 23 * 7 * DAY);
    const rows = await this.db
      .select({ day: sql<string>`to_char(date_trunc('day', ${events.at} at time zone 'UTC'), 'YYYY-MM-DD')`, n: sql<number>`count(*)::int` })
      .from(events)
      .where(and(eq(events.userId, userId), gte(events.at, from)))
      .groupBy(sql`1`);
    const counts = new Map(rows.map((r) => [r.day, r.n]));
    const heatmap = Array.from({ length: 24 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const date = new Date(from.getTime() + (w * 7 + d) * DAY);
        const key = date.toISOString().slice(0, 10);
        return { date: key, count: date > now ? -1 : counts.get(key) ?? 0 };
      }),
    );

    // streak: consecutive days (ending today or yesterday) with any activity
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const key = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - i * DAY).toISOString().slice(0, 10);
      if (counts.get(key)) streak++;
      else if (i > 0) break;
    }

    const upcoming = await this.db
      .select({ id: applications.id, company: applications.company, role: applications.role, stage: applications.stage,
        at: applications.nextActionAt, label: applications.nextActionLabel })
      .from(applications)
      .where(and(eq(applications.userId, userId), isNotNull(applications.nextActionAt), gte(applications.nextActionAt, new Date(now.getTime() - DAY))))
      .orderBy(asc(applications.nextActionAt))
      .limit(5);

    const followUps = apps
      .filter((a) => a.stage === "applied" && a.appliedAt && now.getTime() - a.appliedAt.getTime() > 5 * DAY)
      .map((a) => ({ id: a.id, company: a.company, role: a.role, days: Math.floor((now.getTime() - a.appliedAt!.getTime()) / DAY) }));

    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
    return {
      total: apps.length,
      byStage,
      weeklyGoal: user?.weeklyGoal ?? 10,
      sentThisWeek,
      streak,
      responseRate: pct(responded, sent),
      funnel: [
        { key: "applied", value: sent, rate: 100 },
        { key: "responded", value: responded, rate: pct(responded, sent) },
        { key: "interview", value: interviews, rate: pct(interviews, responded) },
        { key: "offer", value: offers, rate: pct(offers, interviews) },
      ],
      heatmap,
      upcoming,
      followUps,
    };
  }
}
