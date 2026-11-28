import { Inject, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "crypto";
import { and, asc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { DB, Db } from "../db/db.module";
import { applications, STAGES, users } from "../db/schema";

const STAGE_KY: Record<(typeof STAGES)[number], string> = {
  saved: "Сакталган", applied: "Жөнөтүлдү", interview: "Маек", test: "Тест", offer: "Офер", rejected: "Баш тартуу",
};
const HOUR = 3_600_000;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

type Update = { update_id: number; message?: { chat: { id: number }; text?: string; from?: { first_name?: string } } };

@Injectable()
export class TelegramService implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger(TelegramService.name);
  private username: string | null = null;
  private offset = 0;
  private stopped = false;
  private timer?: NodeJS.Timeout;
  private abort?: AbortController;

  constructor(@Inject(DB) private readonly db: Db, private readonly cfg: ConfigService) {}

  get token() { return this.cfg.get<string>("TELEGRAM_BOT_TOKEN") ?? ""; }
  get enabled() { return !!this.token; }
  get botUsername() { return this.username ?? this.cfg.get<string>("TELEGRAM_BOT_USERNAME") ?? null; }
  private get api() { return `${(this.cfg.get<string>("TELEGRAM_API_URL") ?? "https://api.telegram.org").replace(/\/$/, "")}/bot${this.token}`; }
  private get tzOffsetHours() { return Number(this.cfg.get<string>("APP_TZ_OFFSET") ?? 6); } // Bishkek = UTC+6
  private get webUrl() { return (this.cfg.get<string>("WEB_ORIGIN") ?? "http://localhost:3100").split(",")[0]; }

  async onModuleInit() {
    if (!this.enabled) return;
    try {
      const me = await this.call<{ username: string }>("getMe", {});
      this.username = me.username;
      this.log.log(`Telegram bot @${me.username} ready`);
    } catch (e) {
      this.log.warn(`Telegram getMe failed: ${(e as Error).message}`);
    }
    if (this.cfg.get<string>("TELEGRAM_POLLING") !== "false") void this.poll();
    if (this.cfg.get<string>("TELEGRAM_REMINDERS") !== "false") this.timer = setInterval(() => void this.tick().catch((e) => this.log.warn(e.message)), 60_000);
  }

  onApplicationShutdown() {
    this.stopped = true;
    this.abort?.abort();
    if (this.timer) clearInterval(this.timer);
  }

  async call<T>(method: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const res = await fetch(`${this.api}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: signal ?? AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as { ok: boolean; result: T; description?: string };
    if (!data.ok) throw new Error(`${method}: ${data.description ?? res.status}`);
    return data.result;
  }

  send(chatId: string, html: string) {
    return this.call("sendMessage", { chat_id: chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true });
  }

  private async poll() {
    while (!this.stopped) {
      try {
        this.abort = new AbortController();
        const t = setTimeout(() => this.abort?.abort(), 35_000);
        const updates = await this.call<Update[]>("getUpdates", { offset: this.offset, timeout: 25, allowed_updates: ["message"] }, this.abort.signal);
        clearTimeout(t);
        for (const u of updates) {
          this.offset = u.update_id + 1;
          await this.handleUpdate(u).catch((e) => this.log.warn(`update failed: ${(e as Error).message}`));
        }
      } catch (e) {
        if (this.stopped) return;
        this.log.warn(`poll: ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, 5_000));
      }
    }
  }

  // ---------- linking ----------
  async createLink(userId: string) {
    const code = randomBytes(12).toString("base64url");
    await this.db.update(users).set({ telegramLinkCode: code }).where(eq(users.id, userId));
    return { code, url: this.botUsername ? `https://t.me/${this.botUsername}?start=${code}` : null };
  }

  async unlink(userId: string) {
    await this.db.update(users).set({ telegramChatId: null, telegramLinkCode: null }).where(eq(users.id, userId));
    return { ok: true };
  }

  async status(userId: string) {
    const u = await this.db.query.users.findFirst({ where: eq(users.id, userId) });
    return { enabled: this.enabled, botUsername: this.botUsername, linked: !!u?.telegramChatId };
  }

  async handleUpdate(u: Update) {
    const msg = u.message;
    if (!msg?.text) return;
    const chatId = String(msg.chat.id);
    const [cmd, arg] = msg.text.trim().split(/\s+/, 2);
    if (cmd === "/start" && arg) {
      const user = await this.db.query.users.findFirst({ where: eq(users.telegramLinkCode, arg) });
      if (!user) return this.send(chatId, "Шилтеме эскирип калган. JobPilot'тун жөндөөлөрүнөн жаңы шилтеме алыңыз.");
      await this.db.update(users).set({ telegramChatId: chatId, telegramLinkCode: null }).where(eq(users.id, user.id));
      return this.send(chatId, `✅ Салам, <b>${esc(user.name)}</b>! JobPilot туташты.\n\nМаек, тест жана башка кадамдардан 2 саат мурун эскертем, ар күнү эртең менен кыскача план жиберем.\n\n/today — бүгүнкү план\n/stop — эскертүүлөрдү өчүрүү`);
    }
    const user = await this.db.query.users.findFirst({ where: eq(users.telegramChatId, chatId) });
    if (!user) return this.send(chatId, "Бул чат JobPilot аккаунтуна туташкан эмес. Сайттагы <b>Жөндөөлөр → Telegram</b> бөлүмүнөн туташтырыңыз.");
    if (cmd === "/stop") {
      await this.unlink(user.id);
      return this.send(chatId, "Эскертүүлөр өчүрүлдү. Кайра туташтыруу үчүн сайттагы жөндөөлөрдү колдонуңуз.");
    }
    if (cmd === "/today" || cmd === "/start") return this.send(chatId, await this.digestText(user.id, user.name, new Date()));
    return this.send(chatId, "Буйруктар: /today — бүгүнкү план, /stop — эскертүүлөрдү өчүрүү");
  }

  // ---------- reminders ----------
  private localDate(d: Date) {
    return new Date(d.getTime() + this.tzOffsetHours * HOUR).toISOString().slice(0, 10);
  }
  private localTime(d: Date) {
    return new Date(d.getTime() + this.tzOffsetHours * HOUR).toISOString().slice(11, 16);
  }

  async digestText(userId: string, name: string, now: Date) {
    const soon = await this.db
      .select({ company: applications.company, role: applications.role, at: applications.nextActionAt, label: applications.nextActionLabel, stage: applications.stage })
      .from(applications)
      .where(and(eq(applications.userId, userId), isNotNull(applications.nextActionAt), gte(applications.nextActionAt, now), lte(applications.nextActionAt, new Date(now.getTime() + 48 * HOUR))))
      .orderBy(asc(applications.nextActionAt));
    const stale = await this.db
      .select({ company: applications.company, appliedAt: applications.appliedAt })
      .from(applications)
      .where(and(eq(applications.userId, userId), eq(applications.stage, "applied"), lte(applications.appliedAt, new Date(now.getTime() - 7 * 24 * HOUR))));
    const lines = [`☀️ <b>Кутман таң, ${esc(name.split(" ")[0])}!</b>`];
    if (soon.length) {
      lines.push("", "<b>Жакынкы 2 күн:</b>");
      for (const s of soon) {
        const day = this.localDate(s.at!) === this.localDate(now) ? "бүгүн" : "эртең";
        lines.push(`• ${day} ${this.localTime(s.at!)} — ${esc(s.label ?? STAGE_KY[s.stage])} · ${esc(s.company)}`);
      }
    } else lines.push("", "Жакынкы 2 күндө пландалган кадам жок.");
    if (stale.length) {
      lines.push("", `<b>Жооп күтүп жаткандар (7+ күн):</b> ${stale.map((s) => esc(s.company)).join(", ")}`, "Кыска эскертүү кат жөнөтүп көрүңүз.");
    }
    lines.push("", `<a href="${this.webUrl}">JobPilot'ту ачуу</a>`);
    return lines.join("\n");
  }

  /** Runs every minute: 2-hour heads-up for next actions + one morning digest per user per day. */
  async tick(now = new Date()) {
    let sent = 0;
    const due = await this.db
      .select({ id: applications.id, company: applications.company, role: applications.role, at: applications.nextActionAt, label: applications.nextActionLabel, stage: applications.stage, chatId: users.telegramChatId })
      .from(applications)
      .innerJoin(users, eq(users.id, applications.userId))
      .where(and(
        isNotNull(users.telegramChatId),
        isNotNull(applications.nextActionAt),
        gte(applications.nextActionAt, now),
        lte(applications.nextActionAt, new Date(now.getTime() + 2 * HOUR)),
        isNull(applications.remindedAt),
      ));
    for (const d of due) {
      const mins = Math.max(1, Math.round((d.at!.getTime() - now.getTime()) / 60_000));
      const left = mins >= 60 ? `${Math.floor(mins / 60)} саат ${mins % 60 ? `${mins % 60} мүн` : ""}`.trim() : `${mins} мүнөт`;
      await this.send(d.chatId!, `⏰ <b>${left} калды:</b> ${esc(d.label ?? STAGE_KY[d.stage])}\n${esc(d.company)} · ${esc(d.role)}\n🕑 ${this.localTime(d.at!)}\n\n<a href="${this.webUrl}/applications/${d.id}">Арызды ачуу</a>${d.stage === "interview" ? ` · <a href="${this.webUrl}/applications/${d.id}/interview">Маекке даярдануу</a>` : ""}`);
      await this.db.update(applications).set({ remindedAt: now }).where(eq(applications.id, d.id));
      sent++;
    }

    const localHour = new Date(now.getTime() + this.tzOffsetHours * HOUR).getUTCHours();
    const today = this.localDate(now);
    if (localHour >= 9) {
      const recipients = await this.db
        .select({ id: users.id, name: users.name, chatId: users.telegramChatId })
        .from(users)
        .where(and(isNotNull(users.telegramChatId), eq(users.remindDaily, true), or(isNull(users.digestSentOn), sql`${users.digestSentOn} <> ${today}`)));
      for (const u of recipients) {
        await this.db.update(users).set({ digestSentOn: today }).where(eq(users.id, u.id));
        await this.send(u.chatId!, await this.digestText(u.id, u.name, now));
        sent++;
      }
    }
    return sent;
  }
}
