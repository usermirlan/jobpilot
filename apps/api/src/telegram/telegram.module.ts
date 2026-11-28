import { Controller, Delete, Get, Global, Module, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { eq } from "drizzle-orm";
import { Inject } from "@nestjs/common";
import { JwtGuard } from "../auth/jwt.guard";
import { AuthUser, CurrentUser } from "../common/current-user";
import { DB, Db } from "../db/db.module";
import { users } from "../db/schema";
import { TelegramService } from "./telegram.service";

@ApiTags("telegram")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("telegram")
class TelegramController {
  constructor(private readonly tg: TelegramService, @Inject(DB) private readonly db: Db) {}
  @Get() status(@CurrentUser() u: AuthUser) { return this.tg.status(u.id); }
  @Post("link") link(@CurrentUser() u: AuthUser) { return this.tg.createLink(u.id); }
  @Delete("link") unlink(@CurrentUser() u: AuthUser) { return this.tg.unlink(u.id); }
  @Post("test")
  async test(@CurrentUser() u: AuthUser) {
    const user = await this.db.query.users.findFirst({ where: eq(users.id, u.id) });
    if (!this.tg.enabled || !user?.telegramChatId) return { ok: false };
    await this.tg.send(user.telegramChatId, await this.tg.digestText(user.id, user.name, new Date(), user.lang));
    return { ok: true };
  }
}

@Global()
@Module({ controllers: [TelegramController], providers: [TelegramService], exports: [TelegramService] })
export class TelegramModule {}
