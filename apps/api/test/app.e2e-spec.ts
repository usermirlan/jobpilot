import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { Pool } from "pg";
import request from "supertest";

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://jobpilot:jobpilot@localhost:5432/jobpilot_test";

const RESUME = `Мирлан Акунали уулу — Junior Python / Fullstack Developer.
FlowForge: FastAPI, Celery, Redis, PostgreSQL, WebSocket, Docker Compose.
DocuMind: FastAPI, PostgreSQL + pgvector, pytest (27 тест).
Too Arna: Django, PostGIS, Next.js, TypeScript, React.`;

const VACANCY = `Python / FastAPI Developer.
Талаптар: Python 3, FastAPI, PostgreSQL, Docker, Redis же Celery, Kubernetes артыкчылык, pytest менен тест жазуу.`;

describe("JobPilot API (e2e)", () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let token = "";
  let other = "";
  let appId = "";

  beforeAll(async () => {
    // clean database for a deterministic run
    const pool = new Pool({ connectionString: DATABASE_URL });
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
    await pool.end();

    process.env.DATABASE_URL = DATABASE_URL;
    process.env.JWT_SECRET = "test-secret";
    process.env.LLM_API_KEY = "";
    const { AppModule } = await import("../src/app.module");
    const { setupApp } = await import("../src/setup");
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = setupApp(mod.createNestApplication());
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = () => ({ Authorization: `Bearer ${token}` });

  it("health reports offline AI mode without a key", async () => {
    const r = await http.get("/api/health").expect(200);
    expect(r.body).toEqual({ ok: true, ai: "offline" });
  });

  it("registers, rejects duplicates and bad input", async () => {
    const r = await http.post("/api/auth/register").send({ name: "Мирлан", email: "Mirlan@Example.com", password: "password123" }).expect(201);
    expect(r.body.token).toBeTruthy();
    expect(r.body.user.email).toBe("mirlan@example.com");
    token = r.body.token;
    await http.post("/api/auth/register").send({ name: "Xan", email: "mirlan@example.com", password: "password123" }).expect(409);
    await http.post("/api/auth/register").send({ name: "Y", email: "not-an-email", password: "short" }).expect(400);
  });

  it("logs in and protects routes", async () => {
    await http.post("/api/auth/login").send({ email: "mirlan@example.com", password: "wrong" }).expect(401);
    const r = await http.post("/api/auth/login").send({ email: "mirlan@example.com", password: "password123" }).expect(200);
    expect(r.body.user.name).toBe("Мирлан");
    await http.get("/api/auth/me").expect(401);
    const me = await http.get("/api/auth/me").set(auth()).expect(200);
    expect(me.body.weeklyGoal).toBe(10);
  });

  it("saves the resume", async () => {
    await http.put("/api/resume").set(auth()).send({ content: RESUME }).expect(200);
    const r = await http.get("/api/resume").set(auth()).expect(200);
    expect(r.body.content).toContain("FlowForge");
  });

  it("creates an application and analyses it automatically", async () => {
    const r = await http
      .post("/api/applications")
      .set(auth())
      .send({ company: "TengriTech", role: "Python / FastAPI Developer", mode: "Remote", description: VACANCY })
      .expect(201);
    appId = r.body.id;
    expect(r.body.aiMode).toBe("offline");
    expect(r.body.match).toBeGreaterThanOrEqual(60);
    const reqs = r.body.analysis.requirements as { name: string; status: string }[];
    expect(reqs.find((x) => x.name === "FastAPI")?.status).toBe("match");
    expect(reqs.find((x) => x.name === "Kubernetes")?.status).toBe("partial"); // Docker is related experience
    expect(r.body.analysis.tips.length).toBeGreaterThan(0);
  });

  it("rejects unknown fields", async () => {
    await http.post("/api/applications").set(auth()).send({ company: "A", role: "B", hacker: true }).expect(400);
  });

  it("moves through stages and records events", async () => {
    const a = await http.patch(`/api/applications/${appId}`).set(auth()).send({ stage: "applied" }).expect(200);
    expect(a.body.appliedAt).toBeTruthy();
    const b = await http
      .patch(`/api/applications/${appId}`)
      .set(auth())
      .send({ stage: "interview", nextActionAt: new Date(Date.now() + 86_400_000).toISOString(), nextActionLabel: "Маек" })
      .expect(200);
    expect(b.body.stage).toBe("interview");
    await http.post("/api/applications").set(auth()).send({ company: "Nomad Soft", role: "Junior Python", stage: "applied" }).expect(201);
  });

  it("lists and filters", async () => {
    const all = await http.get("/api/applications").set(auth()).expect(200);
    expect(all.body).toHaveLength(2);
    const f = await http.get("/api/applications?stage=interview").set(auth()).expect(200);
    expect(f.body).toHaveLength(1);
    const q = await http.get("/api/applications?q=nomad").set(auth()).expect(200);
    expect(q.body[0].company).toBe("Nomad Soft");
  });

  it("computes the overview", async () => {
    const r = await http.get("/api/stats/overview").set(auth()).expect(200);
    expect(r.body.total).toBe(2);
    expect(r.body.byStage.interview).toBe(1);
    expect(r.body.funnel[0]).toEqual({ key: "applied", value: 2, rate: 100 });
    expect(r.body.funnel[2].value).toBe(1);
    expect(r.body.sentThisWeek).toBe(2);
    expect(r.body.heatmap).toHaveLength(24);
    expect(r.body.streak).toBeGreaterThanOrEqual(1);
    expect(r.body.upcoming[0].label).toBe("Маек");
  });

  it("writes cover letters in three languages", async () => {
    for (const lang of ["ky", "ru", "en"]) {
      const r = await http.post(`/api/applications/${appId}/letters`).set(auth()).send({ lang }).expect(201);
      expect(r.body.content).toContain("TengriTech");
      expect(r.body.content).toContain("Мирлан");
    }
    const full = await http.get(`/api/applications/${appId}`).set(auth()).expect(200);
    expect(full.body.letters).toHaveLength(3);
  });

  it("isolates users", async () => {
    const r = await http.post("/api/auth/register").send({ name: "Other", email: "other@example.com", password: "password123" }).expect(201);
    other = r.body.token;
    await http.get(`/api/applications/${appId}`).set({ Authorization: `Bearer ${other}` }).expect(404);
    const list = await http.get("/api/applications").set({ Authorization: `Bearer ${other}` }).expect(200);
    expect(list.body).toHaveLength(0);
  });

  it("deletes", async () => {
    await http.delete(`/api/applications/${appId}`).set(auth()).expect(200);
    await http.get(`/api/applications/${appId}`).set(auth()).expect(404);
  });
});
