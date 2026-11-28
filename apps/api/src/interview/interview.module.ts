import { Body, Controller, Get, Inject, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";
import { and, asc, eq } from "drizzle-orm";
import { AiService } from "../ai/ai.service";
import { JwtGuard } from "../auth/jwt.guard";
import { AuthUser, CurrentUser } from "../common/current-user";
import { Lang, ReqLang } from "../common/lang";
import { DB, Db } from "../db/db.module";
import { applications, events, questions, resumes } from "../db/schema";

class AnswerDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(6000) answer: string;
}

@Injectable()
export class InterviewService {
  constructor(@Inject(DB) private readonly db: Db, private readonly ai: AiService) {}

  private async app(userId: string, id: string) {
    const a = await this.db.query.applications.findFirst({ where: and(eq(applications.id, id), eq(applications.userId, userId)) });
    if (!a) throw new NotFoundException("Арыз табылган жок");
    return a;
  }
  private async resume(userId: string) {
    return (await this.db.query.resumes.findFirst({ where: eq(resumes.userId, userId) }))?.content ?? "";
  }

  async list(userId: string, id: string) {
    await this.app(userId, id);
    return this.db.select().from(questions).where(eq(questions.applicationId, id)).orderBy(asc(questions.position));
  }

  /** (Re)generates the question set. Answered questions are kept, unanswered ones are replaced. */
  async generate(userId: string, id: string, lang: Lang = "ky") {
    const a = await this.app(userId, id);
    const existing = await this.list(userId, id);
    const kept = existing.filter((q) => q.answer);
    const drafts = await this.ai.questions({ resume: await this.resume(userId), role: a.role, company: a.company, description: a.description, lang });
    const fresh = drafts.filter((d) => !kept.some((k) => k.question === d.question));
    await this.db.transaction(async (tx) => {
      for (const q of existing.filter((q) => !q.answer)) await tx.delete(questions).where(eq(questions.id, q.id));
      if (fresh.length) await tx.insert(questions).values(fresh.map((d, i) => ({ ...d, applicationId: id, position: kept.length + i })));
    });
    return { aiMode: this.ai.mode, questions: await this.list(userId, id) };
  }

  async answer(userId: string, id: string, qid: string, answer: string, lang: Lang = "ky") {
    await this.app(userId, id);
    const q = await this.db.query.questions.findFirst({ where: and(eq(questions.id, qid), eq(questions.applicationId, id)) });
    if (!q) throw new NotFoundException("Суроо табылган жок");
    const feedback = await this.ai.feedback(q, answer, await this.resume(userId), lang);
    const [row] = await this.db.update(questions).set({ answer, feedback, answeredAt: new Date() }).where(eq(questions.id, qid)).returning();
    await this.db.insert(events).values({ userId, applicationId: id, type: "interview", meta: { score: feedback.score } });
    return { ...row, aiMode: this.ai.mode };
  }
}

@ApiTags("interview")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("applications/:id/questions")
class InterviewController {
  constructor(private readonly svc: InterviewService) {}
  @Get() list(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.svc.list(u.id, id);
  }
  @Post() generate(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string, @ReqLang() lang: Lang) {
    return this.svc.generate(u.id, id, lang);
  }
  @Patch(":qid") answer(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Param("qid", ParseUUIDPipe) qid: string, @Body() dto: AnswerDto, @ReqLang() lang: Lang) {
    return this.svc.answer(u.id, id, qid, dto.answer, lang);
  }
}

@Module({ controllers: [InterviewController], providers: [InterviewService] })
export class InterviewModule {}
