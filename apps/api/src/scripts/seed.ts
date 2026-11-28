/* Demo data: npm run seed  →  demo@jobpilot.dev / demo12345 */
import "reflect-metadata";
import * as bcrypt from "bcryptjs";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq } from "drizzle-orm";
import { join } from "path";
import { Pool } from "pg";
import { config } from "dotenv";
import * as schema from "../db/schema";
import { heuristicAnalysis } from "../ai/heuristics";

const DAY = 86_400_000;
/** N days from today at the given hour in Bishkek time (UTC+6). */
function atLocal(days: number, hour: number) {
  const d = new Date(Date.now() + 6 * 3_600_000);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days, hour - 6, 0));
}

const RESUME = `Мирлан Акунали уулу — Junior Python / Fullstack Developer, Ош, Кыргызстан.
Стек: Python, FastAPI, Django, Django REST Framework, PostgreSQL, Redis, Celery, Docker, Git, Linux, REST API, WebSocket.
Frontend: TypeScript, React, Next.js, Tailwind.
FlowForge — FastAPI + Celery + Redis, PostgreSQL, WebSocket, Docker Compose менен тапшырмалар платформасы.
DocuMind — FastAPI, PostgreSQL + pgvector, RAG, pytest менен 27 тест.
Too Arna — Django, PostGIS, Next.js, TypeScript картадагы тоо маршруттары.
Англис тили: B1.`;

const V = {
  fastapi: "Python / FastAPI Developer. Талаптар: Python, FastAPI, PostgreSQL, Docker, Redis, Celery, Kubernetes артыкчылык, pytest.",
  django: "Junior Django Developer. Django, Django REST Framework, PostgreSQL, Git, Linux, REST API. English is a plus.",
  fullstack: "Fullstack Engineer: TypeScript, React, Next.js, Node.js, PostgreSQL, Docker, CI/CD, AWS.",
  backend: "Backend Developer (Python). FastAPI or Flask, MySQL, RabbitMQ, Docker, Kubernetes, GraphQL.",
  react: "Frontend Developer. React, TypeScript, Next.js, Vue is a plus, REST API, Git.",
};

const APPS: { company: string; role: string; v: keyof typeof V; stage: schema.Stage; days: number; mode: string; salary?: string; next?: [number, string, number?] }[] = [
  { company: "TengriTech", role: "Python / FastAPI Developer", v: "fastapi", stage: "interview", days: 9, mode: "Remote", salary: "$1200–1600", next: [1, "Техникалык маек", 15] },
  { company: "Nomad Soft", role: "Junior Django Developer", v: "django", stage: "test", days: 6, mode: "Бишкек", salary: "60 000 сом", next: [3, "Тест тапшырманы жөнөтүү"] },
  { company: "Optima Bank", role: "Backend Developer", v: "backend", stage: "applied", days: 8, mode: "Гибрид" },
  { company: "Kaspi Lab", role: "Fullstack Engineer", v: "fullstack", stage: "applied", days: 3, mode: "Remote", salary: "$1500+" },
  { company: "Bilimkana", role: "Python Developer", v: "fastapi", stage: "offer", days: 21, mode: "Ош", salary: "80 000 сом", next: [2, "Офферге жооп берүү"] },
  { company: "Mbank", role: "Frontend Developer", v: "react", stage: "rejected", days: 16, mode: "Бишкек" },
  { company: "Cloud Steppe", role: "Junior Backend (Python)", v: "fastapi", stage: "applied", days: 1, mode: "Remote" },
  { company: "Ala Dev Studio", role: "Django Developer", v: "django", stage: "saved", days: 0, mode: "Remote" },
  { company: "Silk Data", role: "Fullstack (Next.js + Python)", v: "fullstack", stage: "saved", days: 0, mode: "Гибрид" },
  { company: "Aiyl Tech", role: "Python Intern", v: "django", stage: "interview", days: 5, mode: "Ош", next: [5, "HR менен таанышуу", 11] },
  { company: "Zet Group", role: "Backend Developer", v: "backend", stage: "rejected", days: 25, mode: "Remote" },
];

type SeedDb = NodePgDatabase<typeof schema>;

/** Recreates the demo account. With ifStale, does nothing while the demo user is younger than 3 days. */
export async function seedDemo(db: SeedDb, opts: { ifStale?: boolean } = {}) {
  const email = "demo@jobpilot.dev";
  if (opts.ifStale) {
    const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
    if (existing && Date.now() - existing.createdAt.getTime() < 3 * DAY) return false;
  }
  await db.delete(schema.users).where(eq(schema.users.email, email));
  const [u] = await db.insert(schema.users).values({ email, name: "Мирлан", passwordHash: await bcrypt.hash("demo12345", 10), weeklyGoal: 10 }).returning();
  await db.insert(schema.resumes).values({ userId: u.id, content: RESUME });

  const now = Date.now();
  for (const a of APPS) {
    const analysis = heuristicAnalysis(RESUME, `${a.role}\n${V[a.v]}`);
    const created = new Date(now - (a.days + 1) * DAY);
    const applied = a.stage === "saved" ? null : new Date(now - a.days * DAY);
    const [row] = await db.insert(schema.applications).values({
      userId: u.id, company: a.company, role: a.role, mode: a.mode, salary: a.salary, description: V[a.v], stage: a.stage,
      match: analysis.match, analysis, appliedAt: applied, createdAt: created, updatedAt: applied ?? created,
      nextActionAt: a.next ? atLocal(a.next[0], a.next[2] ?? 14) : null, nextActionLabel: a.next?.[1] ?? null,
    }).returning();
    await db.insert(schema.events).values({ userId: u.id, applicationId: row.id, type: "created", at: created });
    await db.insert(schema.events).values({ userId: u.id, applicationId: row.id, type: "analyzed", at: created });
    if (applied) await db.insert(schema.events).values({ userId: u.id, applicationId: row.id, type: "stage", meta: { to: a.stage }, at: applied });
  }
  // background activity for the heatmap (deterministic pseudo-random)
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const bg: (typeof schema.events.$inferInsert)[] = [];
  for (let d = 1; d < 168; d++) {
    const n = rnd() < 0.35 ? 0 : Math.floor(rnd() * (d < 30 ? 6 : 4));
    for (let i = 0; i < n; i++) bg.push({ userId: u.id, type: "analyzed", at: new Date(now - d * DAY) });
  }
  if (bg.length) await db.insert(schema.events).values(bg);
  return true;
}

async function main() {
  config({ path: [".env", "../../.env"] });
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });
  await migrate(db, { migrationsFolder: join(__dirname, "..", "..", "drizzle") });
  await seedDemo(db);
  console.log(`Seeded ${APPS.length} applications for demo@jobpilot.dev / demo12345`);
  await pool.end();
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
