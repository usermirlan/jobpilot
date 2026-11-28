import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createServer, Server } from "http";
import { AddressInfo } from "net";
import { Pool } from "pg";
import request from "supertest";

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://jobpilot:jobpilot@localhost:5432/jobpilot_test";
const RESUME = `Мирлан Акунали уулу — Junior Python Developer.
FlowForge — FastAPI + Celery + Redis, PostgreSQL, Docker Compose.
DocuMind — FastAPI, PostgreSQL + pgvector, pytest менен 27 тест.`;

describe("Interview prep + Telegram (e2e)", () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let fake: Server;
  const sent: { method: string; body: Record<string, unknown> }[] = [];
  let token = "";
  let appId = "";
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    fake = createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        const method = req.url!.split("/").pop()!;
        sent.push({ method, body: raw ? JSON.parse(raw) : {} });
        const result = method === "getMe" ? { username: "jobpilot_test_bot" } : method === "getUpdates" ? [] : { message_id: 1 };
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ ok: true, result }));
      });
    }).listen(0);
    const port = (fake.address() as AddressInfo).port;

    const pool = new Pool({ connectionString: DATABASE_URL });
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
    await pool.end();
    Object.assign(process.env, {
      DATABASE_URL, JWT_SECRET: "test", LLM_API_KEY: "", TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_API_URL: `http://127.0.0.1:${port}`,
      TELEGRAM_POLLING: "false", TELEGRAM_REMINDERS: "false", WEB_ORIGIN: "https://jobpilot.example",
    });
    const { AppModule } = await import("../src/app.module");
    const { setupApp } = await import("../src/setup");
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = setupApp(mod.createNestApplication());
    await app.init();
    http = request(app.getHttpServer());

    token = (await http.post("/api/auth/register").send({ name: "Мирлан", email: "m@example.com", password: "password123" })).body.token;
    await http.put("/api/resume").set(auth()).send({ content: RESUME });
    appId = (await http.post("/api/applications").set(auth()).send({
      company: "TengriTech", role: "Python / FastAPI Developer", stage: "interview",
      description: "Requirements: Python, FastAPI, PostgreSQL, Docker, Redis, Kubernetes.",
    })).body.id;
  });

  afterAll(async () => {
    await app?.close();
    fake?.close();
  });

  it("generates an interview question set from the vacancy", async () => {
    const r = await http.post(`/api/applications/${appId}/questions`).set(auth()).expect(201);
    expect(r.body.aiMode).toBe("offline");
    const qs = r.body.questions as { kind: string; topic: string; hint: string }[];
    expect(qs.length).toBeGreaterThanOrEqual(8);
    expect(qs.filter((q) => q.kind === "tech").length).toBe(5);
    expect(qs.some((q) => q.topic === "FastAPI")).toBe(true);
    expect(qs.some((q) => q.kind === "company")).toBe(true);
    expect(qs.find((q) => q.kind === "behavioral" && q.hint.includes("FlowForge"))).toBeTruthy();
  });

  it("scores answers: a strong answer beats a weak one", async () => {
    const qs = (await http.get(`/api/applications/${appId}/questions`).set(auth()).expect(200)).body;
    const fastapi = qs.find((q: { topic: string }) => q.topic === "FastAPI");
    const weak = await http.patch(`/api/applications/${appId}/questions/${fastapi.id}`).set(auth()).send({ answer: "Билбейм так." }).expect(200);
    const strong = await http.patch(`/api/applications/${appId}/questions/${fastapi.id}`).set(auth())
      .send({ answer: "FastAPI'де Depends менен DB session жана auth текшерүүсүн бир жерге чогултам, анан ар бир endpoint'те reuse кылам. Мисал: FlowForge долбоорунда get_db() dependency ар бир сурамга session ачып, жабат, ал эми get_current_user токенди текшерет. Бул тесттерде да ыңгайлуу: dependency_overrides менен 27 тестте жасалма база колдондум." })
      .expect(200);
    expect(weak.body.feedback.score).toBeLessThan(40);
    expect(strong.body.feedback.score).toBeGreaterThan(weak.body.feedback.score + 30);
    expect(strong.body.feedback.good.length).toBeGreaterThan(0);
  });

  it("keeps answered questions when regenerating", async () => {
    const r = await http.post(`/api/applications/${appId}/questions`).set(auth()).expect(201);
    expect(r.body.questions.filter((q: { answer: string | null }) => q.answer).length).toBe(1);
  });

  it("updates settings", async () => {
    const r = await http.patch("/api/auth/me").set(auth()).send({ weeklyGoal: 15, remindDaily: false }).expect(200);
    expect(r.body).toMatchObject({ weeklyGoal: 15, remindDaily: false, telegramLinked: false });
    await http.patch("/api/auth/me").set(auth()).send({ weeklyGoal: 0 }).expect(400);
  });

  it("links Telegram through a deep link and replies in Kyrgyz", async () => {
    const st = await http.get("/api/telegram").set(auth()).expect(200);
    expect(st.body).toEqual({ enabled: true, botUsername: "jobpilot_test_bot", linked: false });
    const link = await http.post("/api/telegram/link").set(auth()).expect(201);
    expect(link.body.url).toBe(`https://t.me/jobpilot_test_bot?start=${link.body.code}`);

    const { TelegramService } = await import("../src/telegram/telegram.service");
    const tg = app.get(TelegramService);
    await tg.handleUpdate({ update_id: 1, message: { chat: { id: 555 }, text: "/start wrong-code" } });
    expect(String(sent.at(-1)!.body.text)).toContain("эскирген");
    await tg.handleUpdate({ update_id: 2, message: { chat: { id: 555 }, text: `/start ${link.body.code}` } });
    expect(sent.at(-1)!.body.chat_id).toBe("555");
    expect(String(sent.at(-1)!.body.text)).toContain("туташты");
    expect((await http.get("/api/telegram").set(auth())).body.linked).toBe(true);
  });

  it("sends one 2-hour reminder per next action and re-arms when it changes", async () => {
    const { TelegramService } = await import("../src/telegram/telegram.service");
    const tg = app.get(TelegramService);
    const at = new Date(Date.now() + 90 * 60_000).toISOString();
    await http.patch(`/api/applications/${appId}`).set(auth()).send({ nextActionAt: at, nextActionLabel: "Техникалык маек" }).expect(200);
    const before = sent.length;
    expect(await tg.tick(new Date())).toBeGreaterThanOrEqual(1);
    const reminder = sent.slice(before).find((s) => String(s.body.text).includes("калды"));
    expect(reminder).toBeTruthy();
    expect(String(reminder!.body.text)).toContain("Техникалык маек");
    expect(String(reminder!.body.text)).toContain(`https://jobpilot.example/applications/${appId}/interview`);
    const n = sent.length;
    await tg.tick(new Date());
    expect(sent.slice(n).filter((s) => String(s.body.text).includes("калды"))).toHaveLength(0); // no duplicate
    await http.patch(`/api/applications/${appId}`).set(auth()).send({ nextActionAt: new Date(Date.now() + 60 * 60_000).toISOString() }).expect(200);
    await tg.tick(new Date());
    expect(sent.slice(n).filter((s) => String(s.body.text).includes("калды"))).toHaveLength(1); // re-armed
  });

  it("sends the morning digest once a day when enabled", async () => {
    const { TelegramService } = await import("../src/telegram/telegram.service");
    const tg = app.get(TelegramService);
    await http.patch("/api/auth/me").set(auth()).send({ remindDaily: true }).expect(200);
    const d = new Date(); const morning = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 4)); // 10:00 Bishkek
    const n = sent.length;
    await tg.tick(morning);
    await tg.tick(new Date(morning.getTime() + 60_000));
    const digests = sent.slice(n).filter((s) => String(s.body.text).includes("Кутман таң"));
    expect(digests).toHaveLength(1);
  });

  it("speaks the request language (x-lang) in offline AI output", async () => {
    const ru = await http.post(`/api/applications/${appId}/analyze`).set({ ...auth(), "x-lang": "ru" }).expect(201);
    expect(ru.body.analysis.summary).toMatch(/требований/);
    const en = await http.post(`/api/applications`).set({ ...auth(), "x-lang": "en" })
      .send({ company: "Acme", role: "Backend Developer", description: "We need Python, FastAPI, PostgreSQL and Kubernetes experience." }).expect(201);
    expect(en.body.analysis.summary).toMatch(/requirements/);
    const qs = await http.post(`/api/applications/${en.body.id}/questions`).set({ ...auth(), "x-lang": "en" }).expect(201);
    const tech = qs.body.questions.find((q: { kind: string }) => q.kind === "tech");
    expect(tech.hint).toMatch(/^Key concepts:/);
    const fb = await http.patch(`/api/applications/${en.body.id}/questions/${tech.id}`).set({ ...auth(), "x-lang": "en" }).send({ answer: "Not sure." }).expect(200);
    expect(fb.body.feedback.improve.join(" ")).toMatch(/too short/);
  });

  it("stores the UI language and uses it for Telegram", async () => {
    const me = await http.patch("/api/auth/me").set(auth()).send({ lang: "ru" }).expect(200);
    expect(me.body.lang).toBe("ru");
    await http.patch("/api/auth/me").set(auth()).send({ lang: "de" }).expect(400);
    const { TelegramService } = await import("../src/telegram/telegram.service");
    const tg = app.get(TelegramService);
    const n = sent.length;
    await tg.handleUpdate({ update_id: 9, message: { chat: { id: 555 }, text: "/today" } });
    expect(String(sent.slice(n).at(-1)!.body.text)).toContain("Доброе утро");
  });

  it("unlinks with /stop", async () => {
    const { TelegramService } = await import("../src/telegram/telegram.service");
    await app.get(TelegramService).handleUpdate({ update_id: 3, message: { chat: { id: 555 }, text: "/stop" } });
    expect((await http.get("/api/telegram").set(auth())).body.linked).toBe(false);
  });
});
