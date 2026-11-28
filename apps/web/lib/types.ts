export const STAGES = ["saved", "applied", "interview", "test", "offer", "rejected"] as const;
export type Stage = (typeof STAGES)[number];

export type RequirementCheck = { name: string; status: "match" | "partial" | "missing"; proof: string };
export type Analysis = { match: number; summary: string; requirements: RequirementCheck[]; tips: string[] };

export type AppCard = {
  id: string; company: string; role: string; location: string | null; mode: string | null; salary: string | null;
  stage: Stage; match: number | null; appliedAt: string | null; nextActionAt: string | null; nextActionLabel: string | null;
  updatedAt: string; createdAt: string;
};
export type Letter = { id: string; lang: "ky" | "ru" | "en"; tone: string; content: string; createdAt: string };
export type AppFull = AppCard & { url: string | null; description: string; notes: string | null; analysis: Analysis | null; letters: Letter[] };

export type Overview = {
  total: number; byStage: Record<Stage, number>; weeklyGoal: number; sentThisWeek: number; streak: number; responseRate: number;
  funnel: { key: "applied" | "responded" | "interview" | "offer"; value: number; rate: number }[];
  heatmap: { date: string; count: number }[][];
  upcoming: { id: string; company: string; role: string; stage: Stage; at: string; label: string | null }[];
  followUps: { id: string; company: string; role: string; days: number }[];
};
export type Me = { id: string; email: string; name: string; weeklyGoal: number; remindDaily: boolean; telegramLinked: boolean };
export type Feedback = { score: number; good: string[]; improve: string[]; sample?: string };
export type Question = {
  id: string; applicationId: string; kind: "tech" | "behavioral" | "company"; topic: string; question: string; hint: string;
  answer: string | null; feedback: Feedback | null; position: number; answeredAt: string | null;
};
export type TgStatus = { enabled: boolean; botUsername: string | null; linked: boolean };

export const STAGE_META: Record<Stage, { label: string; color: string }> = {
  saved: { label: "Сакталган", color: "#9aa1b2" },
  applied: { label: "Жөнөтүлдү", color: "#60a5fa" },
  interview: { label: "Маек", color: "#ffb547" },
  test: { label: "Тест", color: "#a78bfa" },
  offer: { label: "Офер", color: "#4ade80" },
  rejected: { label: "Баш тартуу", color: "#f87171" },
};
