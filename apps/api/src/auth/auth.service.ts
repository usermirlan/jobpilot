import { ConflictException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { DB, Db } from "../db/db.module";
import { resumes, users } from "../db/schema";
import { LoginDto, RegisterDto, UpdateMeDto } from "./dto";

@Injectable()
export class AuthService {
  constructor(@Inject(DB) private readonly db: Db, private readonly jwt: JwtService) {}

  private async token(u: { id: string; email: string; name: string }) {
    return { token: await this.jwt.signAsync({ sub: u.id, email: u.email }), user: { id: u.id, email: u.email, name: u.name } };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const exists = await this.db.query.users.findFirst({ where: eq(users.email, email) });
    if (exists) throw new ConflictException("Бул email менен аккаунт бар");
    const [u] = await this.db
      .insert(users)
      .values({ email, name: dto.name.trim(), passwordHash: await bcrypt.hash(dto.password, 10), lang: dto.lang ?? "ky" })
      .returning();
    await this.db.insert(resumes).values({ userId: u.id, content: "" });
    return this.token(u);
  }

  async login(dto: LoginDto) {
    const u = await this.db.query.users.findFirst({ where: eq(users.email, dto.email.toLowerCase().trim()) });
    if (!u || !(await bcrypt.compare(dto.password, u.passwordHash))) throw new UnauthorizedException("Email же сырсөз туура эмес");
    return this.token(u);
  }

  async me(id: string) {
    const u = await this.db.query.users.findFirst({ where: eq(users.id, id) });
    if (!u) throw new UnauthorizedException();
    return { id: u.id, email: u.email, name: u.name, weeklyGoal: u.weeklyGoal, remindDaily: u.remindDaily, telegramLinked: !!u.telegramChatId, lang: u.lang };
  }

  async update(id: string, dto: UpdateMeDto) {
    const patch: Partial<typeof users.$inferInsert> = {};
    if (dto.name !== undefined) patch.name = dto.name.trim();
    if (dto.weeklyGoal !== undefined) patch.weeklyGoal = dto.weeklyGoal;
    if (dto.remindDaily !== undefined) patch.remindDaily = dto.remindDaily;
    if (dto.lang !== undefined) patch.lang = dto.lang;
    if (Object.keys(patch).length) await this.db.update(users).set(patch).where(eq(users.id, id));
    return this.me(id);
  }
}
