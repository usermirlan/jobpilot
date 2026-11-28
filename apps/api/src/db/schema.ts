import { relations, sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const stageEnum = pgEnum("stage", ["saved", "applied", "interview", "test", "offer", "rejected"]);
export const STAGES = stageEnum.enumValues;
export type Stage = (typeof STAGES)[number];

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  weeklyGoal: integer("weekly_goal").notNull().default(10),
  telegramChatId: varchar("telegram_chat_id", { length: 40 }),
  telegramLinkCode: varchar("telegram_link_code", { length: 40 }),
  remindDaily: boolean("remind_daily").notNull().default(true),
  digestSentOn: varchar("digest_sent_on", { length: 10 }),
  lang: varchar("lang", { length: 2 }).notNull().default("ky"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const resumes = pgTable("resumes", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type RequirementCheck = { name: string; status: "match" | "partial" | "missing"; proof: string };
export type Analysis = { match: number; summary: string; requirements: RequirementCheck[]; tips: string[] };

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    company: varchar("company", { length: 160 }).notNull(),
    role: varchar("role", { length: 200 }).notNull(),
    location: varchar("location", { length: 120 }),
    mode: varchar("mode", { length: 40 }),
    url: text("url"),
    salary: varchar("salary", { length: 80 }),
    description: text("description").notNull().default(""),
    stage: stageEnum("stage").notNull().default("saved"),
    match: integer("match"),
    analysis: jsonb("analysis").$type<Analysis>(),
    notes: text("notes"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    nextActionAt: timestamp("next_action_at", { withTimezone: true }),
    nextActionLabel: varchar("next_action_label", { length: 160 }),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("applications_user_idx").on(t.userId, t.stage)],
);

/** Every meaningful action: powers the activity heatmap and the timeline. */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 40 }).notNull(), // created | stage | analyzed | letter
    meta: jsonb("meta").$type<Record<string, unknown>>().default(sql`'{}'::jsonb`),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("events_user_at_idx").on(t.userId, t.at)],
);

export const letters = pgTable("letters", {
  id: uuid("id").primaryKey().defaultRandom(),
  applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  lang: varchar("lang", { length: 4 }).notNull(),
  tone: varchar("tone", { length: 20 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Feedback = { score: number; good: string[]; improve: string[]; sample?: string };
export type QuestionKind = "tech" | "behavioral" | "company";

export const questions = pgTable(
  "interview_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 20 }).$type<QuestionKind>().notNull(),
    topic: varchar("topic", { length: 80 }).notNull().default(""),
    question: text("question").notNull(),
    hint: text("hint").notNull().default(""),
    answer: text("answer"),
    feedback: jsonb("feedback").$type<Feedback>(),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [index("questions_app_idx").on(t.applicationId, t.position)],
);

export const applicationRelations = relations(applications, ({ many }) => ({ letters: many(letters), questions: many(questions) }));
export const questionRelations = relations(questions, ({ one }) => ({ application: one(applications, { fields: [questions.applicationId], references: [applications.id] }) }));
export const letterRelations = relations(letters, ({ one }) => ({ application: one(applications, { fields: [letters.applicationId], references: [applications.id] }) }));
