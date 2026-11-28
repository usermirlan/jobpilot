import { Controller, Get, Module, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtGuard } from "../auth/jwt.guard";
import { AuthUser, CurrentUser } from "../common/current-user";
import { StatsService } from "./stats.service";

@ApiTags("stats")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("stats")
class StatsController {
  constructor(private readonly stats: StatsService) {}
  @Get("overview")
  overview(@CurrentUser() u: AuthUser) {
    return this.stats.overview(u.id);
  }
}

@Module({ controllers: [StatsController], providers: [StatsService], exports: [StatsService] })
export class StatsModule {}
