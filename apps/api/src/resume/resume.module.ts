import { Body, Controller, Get, Inject, Module, Put, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { IsString, MaxLength } from "class-validator";
import { eq } from "drizzle-orm";
import { JwtGuard } from "../auth/jwt.guard";
import { AuthUser, CurrentUser } from "../common/current-user";
import { DB, Db } from "../db/db.module";
import { resumes } from "../db/schema";

class ResumeDto {
  @ApiProperty({ description: "Resume as plain text" }) @IsString() @MaxLength(30000) content: string;
}

@ApiTags("resume")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("resume")
class ResumeController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  async get(@CurrentUser() u: AuthUser) {
    const r = await this.db.query.resumes.findFirst({ where: eq(resumes.userId, u.id) });
    return { content: r?.content ?? "", updatedAt: r?.updatedAt ?? null };
  }

  @Put()
  async put(@CurrentUser() u: AuthUser, @Body() dto: ResumeDto) {
    const [r] = await this.db
      .insert(resumes)
      .values({ userId: u.id, content: dto.content })
      .onConflictDoUpdate({ target: resumes.userId, set: { content: dto.content, updatedAt: new Date() } })
      .returning();
    return { content: r.content, updatedAt: r.updatedAt };
  }
}

@Module({ controllers: [ResumeController] })
export class ResumeModule {}
