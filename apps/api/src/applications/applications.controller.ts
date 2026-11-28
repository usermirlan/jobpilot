import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { JwtGuard } from "../auth/jwt.guard";
import { AuthUser, CurrentUser } from "../common/current-user";
import { Lang, ReqLang } from "../common/lang";
import { STAGES, type Stage } from "../db/schema";
import { ApplicationsService } from "./applications.service";
import { CreateApplicationDto, LetterDto, UpdateApplicationDto } from "./dto";

@ApiTags("applications")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("applications")
export class ApplicationsController {
  constructor(private readonly apps: ApplicationsService) {}

  @Get()
  @ApiQuery({ name: "q", required: false })
  @ApiQuery({ name: "stage", required: false, enum: STAGES })
  list(@CurrentUser() u: AuthUser, @Query("q") q?: string, @Query("stage") stage?: Stage) {
    return this.apps.list(u.id, q, STAGES.includes(stage as Stage) ? stage : undefined);
  }

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateApplicationDto, @ReqLang() lang: Lang) {
    return this.apps.create(u.id, dto, lang);
  }

  @Get(":id")
  get(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.apps.get(u.id, id);
  }

  @Patch(":id")
  update(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateApplicationDto) {
    return this.apps.update(u.id, id, dto);
  }

  @Delete(":id")
  remove(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.apps.remove(u.id, id);
  }

  @Post(":id/analyze")
  analyze(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string, @ReqLang() lang: Lang) {
    return this.apps.analyze(u.id, id, lang);
  }

  @Post(":id/letters")
  letter(@CurrentUser() u: AuthUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: LetterDto) {
    return this.apps.letter(u.id, id, dto);
  }
}
