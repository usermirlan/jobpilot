import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { AiService } from "../ai/ai.service";
import { DB, Db } from "../db/db.module";
import { applications, events, letters, resumes, Stage, users } from "../db/schema";
import type { Lang } from "../common/lang";
import { CreateApplicationDto, LetterDto, UpdateApplicationDto } from "./dto";

@Injectable()
export class ApplicationsService {
  constructor(@Inject(DB) private readonly db: Db, private readonly ai: AiService) {}

  async list(userId: string, q?: string, stage?: Stage) {
    const conds = [eq(applications.userId, userId)];
    if (stage) conds.push(eq(applications.stage, stage));
    if (q) conds.push(or(ilike(applications.company, `%${q}%`), ilike(applications.role, `%${q}%`))!);
    return this.db
      .select({
        id: applications.id, company: applications.company, role: applications.role, location: applications.location,
        mode: applications.mode, salary: applications.salary, stage: applications.stage, match: applications.match,
        appliedAt: applications.appliedAt, nextActionAt: applications.nextActionAt, nextActionLabel: applications.nextActionLabel,
        updatedAt: applications.updatedAt, createdAt: applications.createdAt,
      })
      .from(applications)
      .where(and(...conds))
      .orderBy(desc(applications.updatedAt));
  }

  async get(userId: string, id: string) {
    const app = await this.db.query.applications.findFirst({
      where: and(eq(applications.id, id), eq(applications.userId, userId)),
      with: { letters: { orderBy: (l, { desc: d }) => [d(l.createdAt)] } },
    });
    if (!app) throw new NotFoundException("Арыз табылган жок");
    return app;
  }

  async create(userId: string, dto: CreateApplicationDto, lang: Lang = "ky") {
    const stage = dto.stage ?? "saved";
    const [app] = await this.db
      .insert(applications)
      .values({ ...dto, description: dto.description ?? "", userId, stage, appliedAt: stage !== "saved" ? new Date() : null })
      .returning();
    await this.db.insert(events).values({ userId, applicationId: app.id, type: "created", meta: { stage } });
    if (app.description.trim().length > 40) return this.analyze(userId, app.id, lang);
    return app;
  }

  async update(userId: string, id: string, dto: UpdateApplicationDto) {
    const current = await this.get(userId, id);
    const patch: Partial<typeof applications.$inferInsert> = { updatedAt: new Date() };
    for (const [k, v] of Object.entries(dto)) if (v !== undefined) (patch as Record<string, unknown>)[k] = v;
    if (dto.nextActionAt !== undefined) patch.nextActionAt = dto.nextActionAt ? new Date(dto.nextActionAt) : null;
    if (dto.nextActionAt !== undefined && String(current.nextActionAt?.toISOString() ?? null) !== String(patch.nextActionAt?.toISOString() ?? null)) patch.remindedAt = null;
    if (dto.stage && dto.stage !== current.stage) {
      if (!current.appliedAt && dto.stage !== "saved") patch.appliedAt = new Date();
      await this.db.insert(events).values({ userId, applicationId: id, type: "stage", meta: { from: current.stage, to: dto.stage } });
    }
    const [app] = await this.db.update(applications).set(patch).where(and(eq(applications.id, id), eq(applications.userId, userId))).returning();
    return app;
  }

  async remove(userId: string, id: string) {
    await this.get(userId, id);
    await this.db.delete(applications).where(and(eq(applications.id, id), eq(applications.userId, userId)));
    return { ok: true };
  }

  private async resumeOf(userId: string) {
    const r = await this.db.query.resumes.findFirst({ where: eq(resumes.userId, userId) });
    return r?.content ?? "";
  }

  async analyze(userId: string, id: string, lang: Lang = "ky") {
    const app = await this.get(userId, id);
    const analysis = await this.ai.analyze(await this.resumeOf(userId), `${app.role}\n${app.description}`, lang);
    const [updated] = await this.db
      .update(applications)
      .set({ analysis, match: analysis.match, updatedAt: new Date() })
      .where(eq(applications.id, id))
      .returning();
    await this.db.insert(events).values({ userId, applicationId: id, type: "analyzed", meta: { match: analysis.match } });
    return { ...updated, aiMode: this.ai.mode };
  }

  async letter(userId: string, id: string, dto: LetterDto) {
    const app = await this.get(userId, id);
    const user = await this.db.query.users.findFirst({ where: eq(users.id, userId) });
    const tone = dto.tone ?? "formal";
    const content = await this.ai.letter({
      lang: dto.lang, tone, name: user?.name ?? "", resume: await this.resumeOf(userId),
      role: app.role, company: app.company, description: app.description,
    });
    const [l] = await this.db.insert(letters).values({ applicationId: id, lang: dto.lang, tone, content }).returning();
    await this.db.insert(events).values({ userId, applicationId: id, type: "letter", meta: { lang: dto.lang } });
    return { ...l, aiMode: this.ai.mode };
  }
}
