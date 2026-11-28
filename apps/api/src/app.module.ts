import { Controller, Get, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AiModule } from "./ai/ai.module";
import { AiService } from "./ai/ai.service";
import { ApplicationsModule } from "./applications/applications.module";
import { AuthModule } from "./auth/auth.module";
import { DbModule } from "./db/db.module";
import { ResumeModule } from "./resume/resume.module";
import { StatsModule } from "./stats/stats.module";
import { InterviewModule } from "./interview/interview.module";
import { TelegramModule } from "./telegram/telegram.module";

@Controller()
class HealthController {
  constructor(private readonly ai: AiService) {}
  @Get("health")
  health() {
    return { ok: true, ai: this.ai.mode };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env", "../../.env"] }),
    DbModule,
    AiModule,
    AuthModule,
    ApplicationsModule,
    ResumeModule,
    StatsModule,
    InterviewModule,
    TelegramModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
