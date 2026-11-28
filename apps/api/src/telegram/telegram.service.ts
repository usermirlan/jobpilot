import { Inject, Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "crypto";
import { and, asc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { DB, Db } from "../db/db.module";
import { applications, users } from "../db/schema";

type Lang = "ky" | "ru" | "en";
const T = {
  ky: {
    stage: { saved: "Сакталган", applied: "Жөнөтүлдү", interview: "Маек", test: "Тест", offer: "Офер", rejected: "Баш тартуу" },
    linked: (n: string) => `✅ Салам, <b>${n}</b>! JobPilot туташты.\n\nМаек, тест жана башка кадамдардан 2 саат мурун эскертем, ар күнү эртең менен кыскача план жиберем.\n\n/today — бүгүнкү план\n/stop — эскертүүлөрдү өчүрүү`,
    stopped: "Эскертүүлөр өчүрүлдү. Кайра туташтыруу үчүн сайттагы жөндөөлөрдү колдонуңуз.",
    help: "Буйруктар: /today — бүгүнкү план, /stop — эскертүүлөрдү өчүрүү",
    morning: (n: string) => `☀️ <b>Кутман таң, ${n}!</b>`,
    next2: "<b>Жакынкы 2 күн:</b>", none2: "Жакынкы 2 күндө пландалган кадам жок.", today: "бүгүн", tomorrow: "эртең",
    stale: (x: string) => `<b>Жооп күтүп жаткандар (7+ күн):</b> ${x}`, staleTip: "Кыска эскертүү кат жөнөтүп көрүңүз.",
    open: "JobPilot'ту ачуу", left: (h: number, m: number) => (h ? `${h} саат${m ? ` ${m} мүн` : ""}` : `${m} мүнөт`), leftLabel: "калды",
    openApp: "Арызды ачуу", prep: "Маекке даярдануу",
  },
  ru: {
    stage: { saved: "Сохранено", applied: "Отправлено", interview: "Интервью", test: "Тестовое", offer: "Оффер", rejected: "Отказ" },
    linked: (n: string) => `✅ Привет, <b>${n}</b>! JobPilot подключён.\n\nНапомню за 2 часа до интервью, тестовых и других шагов, а каждое утро пришлю короткий план.\n\n/today — план на сегодня\n/stop — отключить напоминания`,
    stopped: "Напоминания отключены. Чтобы подключить снова, откройте настройки на сайте.",
    help: "Команды: /today — план на сегодня, /stop — отключить напоминания",
    morning: (n: string) => `☀️ <b>Доброе утро, ${n}!</b>`,
    next2: "<b>Ближайшие 2 дня:</b>", none2: "На ближайшие 2 дня шагов не запланировано.", today: "сегодня", tomorrow: "завтра",
    stale: (x: string) => `<b>Ждут ответа (7+ дней):</b> ${x}`, staleTip: "Попробуйте отправить короткое напоминание.",
    open: "Открыть JobPilot", left: (h: number, m: number) => (h ? `${h} ч${m ? ` ${m} мин` : ""}` : `${m} мин`), leftLabel: "осталось",
    openApp: "Открыть отклик", prep: "Подготовка к интервью",
  },
  en: {
    stage: { saved: "Saved", applied: "Applied", interview: "Interview", test: "Test task", offer: "Offer", rejected: "Rejected" },
    linked: (n: string) => `✅ Hi <b>${n}</b>! JobPilot is connected.\n\nI'll remind you 2 hours before interviews, test tasks and other steps, and send a short plan every morning.\n\n/today — today's plan\n/stop — turn reminders off`,
    stopped: "Reminders are off. Use the settings on the website to connect again.",
    help: "Commands: /today — today's plan, /stop — turn reminders off",
    morning: (n: string) => `☀️ <b>Good morning, ${n}!</b>`,
    next2: "<b>Next 2 days:</b>", none2: "Nothing planned for the next 2 days.", today: "today", tomorrow: "tomorrow",
    stale: (x: string) => `<b>Waiting for a reply (7+ days):</b> ${x}`, staleTip: "Try sending a short follow-up.",
    open: "Open JobPilot", left: (h: number, m: number) => (h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`), leftLabel: "left",
    openApp: "Open application", prep: "Interview prep",
  },
};
const tr = (lang: string | null | undefined) => T[(lang as Lang) in T ? (lang as Lang) : "ky"];
const NOT_LINKED = "Бул чат JobPilot'ко туташкан эмес · Этот чат не подключён к JobPilot · This chat is not linked to JobPilot.\n\nЖөндөөлөр → Telegram · Настройки → Telegram · Settings → Telegram";
const EXPIRED = "Шилтеме эскирген · Ссылка устарела · The link has expired.\n\nЖөндөөлөр → Telegram · Настройки → Telegram · Settings → Telegram";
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
      if (!user) return this.send(chatId, EXPIRED);
      await this.db.update(users).set({ telegramChatId: chatId, telegramLinkCode: null }).where(eq(users.id, user.id));
      return this.send(chatId, tr(user.lang).linked(esc(user.name)));
    }
    const user = await this.db.query.users.findFirst({ where: eq(users.telegramChatId, chatId) });
    if (!user) return this.send(chatId, NOT_LINKED);
    if (cmd === "/stop") {
      await this.unlink(user.id);
      return this.send(chatId, tr(user.lang).stopped);
    }
    if (cmd === "/today" || cmd === "/start") return this.send(chatId, await this.digestText(user.id, user.name, new Date(), user.lang));
    return this.send(chatId, tr(user.lang).help);
  }

  // ---------- reminders ----------
  private localDate(d: Date) {
    return new Date(d.getTime() + this.tzOffsetHours * HOUR).toISOString().slice(0, 10);
  }
  private localTime(d: Date) {
    return new Date(d.getTime() + this.tzOffsetHours * HOUR).toISOString().slice(11, 16);
  }

  async digestText(userId: string, name: string, now: Date, lang?: string | null) {
    const t = tr(lang);
    const soon = await this.db
      .select({ company: applications.company, role: applications.role, at: applications.nextActionAt, label: applications.nextActionLabel, stage: applications.stage })
      .from(applications)
      .where(and(eq(applications.userId, userId), isNotNull(applications.nextActionAt), gte(applications.nextActionAt, now), lte(applications.nextActionAt, new Date(now.getTime() + 48 * HOUR))))
      .orderBy(asc(applications.nextActionAt));
    const stale = await this.db
      .select({ company: applications.company, appliedAt: applications.appliedAt })
      .from(applications)
      .where(and(eq(applications.userId, userId), eq(applications.stage, "applied"), lte(applications.appliedAt, new Date(now.getTime() - 7 * 24 * HOUR))));
    const lines = [t.morning(esc(name.split(" ")[0]))];
    if (soon.length) {
      lines.push("", t.next2);
      for (const s of soon) {
        const day = this.localDate(s.at!) === this.localDate(now) ? t.today : t.tomorrow;
        lines.push(`• ${day} ${this.localTime(s.at!)} — ${esc(s.label ?? t.stage[s.stage])} · ${esc(s.company)}`);
      }
    } else lines.push("", t.none2);
    if (stale.length) {
      lines.push("", t.stale(stale.map((s) => esc(s.company)).join(", ")), t.staleTip);
    }
    lines.push("", `<a href="${this.webUrl}">${t.open}</a>`);
    return lines.join("\n");
  }

  /** Runs every minute: 2-hour heads-up for next actions + one morning digest per user per day. */
  async tick(now = new Date()) {
    let sent = 0;
    const due = await this.db
      .select({ id: applications.id, company: applications.company, role: applications.role, at: applications.nextActionAt, label: applications.nextActionLabel, stage: applications.stage, chatId: users.telegramChatId, lang: users.lang })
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
      const t = tr(d.lang);
      const mins = Math.max(1, Math.round((d.at!.getTime() - now.getTime()) / 60_000));
      const left = t.left(Math.floor(mins / 60), mins % 60);
      await this.send(d.chatId!, `⏰ <b>${left} ${t.leftLabel}:</b> ${esc(d.label ?? t.stage[d.stage])}\n${esc(d.company)} · ${esc(d.role)}\n🕑 ${this.localTime(d.at!)}\n\n<a href="${this.webUrl}/applications/${d.id}">${t.openApp}</a>${d.stage === "interview" ? ` · <a href="${this.webUrl}/applications/${d.id}/interview">${t.prep}</a>` : ""}`);
      await this.db.update(applications).set({ remindedAt: now }).where(eq(applications.id, d.id));
      sent++;
    }

    const localHour = new Date(now.getTime() + this.tzOffsetHours * HOUR).getUTCHours();
    const today = this.localDate(now);
    if (localHour >= 9) {
      const recipients = await this.db
        .select({ id: users.id, name: users.name, chatId: users.telegramChatId, lang: users.lang })
        .from(users)
        .where(and(isNotNull(users.telegramChatId), eq(users.remindDaily, true), or(isNull(users.digestSentOn), sql`${users.digestSentOn} <> ${today}`)));
      for (const u of recipients) {
        await this.db.update(users).set({ digestSentOn: today }).where(eq(users.id, u.id));
        await this.send(u.chatId!, await this.digestText(u.id, u.name, now, u.lang));
        sent++;
      }
    }
    return sent;
  }
}
