import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Analysis, Feedback, QuestionKind } from "../db/schema";
import { DraftQuestion, heuristicFeedback, heuristicQuestions, KEYS_PREFIX } from "./interview";
import { heuristicAnalysis, heuristicLetter } from "./heuristics";

import type { Lang } from "../common/lang";
const LANG_NAME: Record<Lang, string> = { ky: "Kyrgyz", ru: "Russian", en: "English" };

@Injectable()
export class AiService {
  private readonly log = new Logger(AiService.name);
  constructor(private readonly cfg: ConfigService) {}

  get mode(): "llm" | "offline" {
    return this.cfg.get<string>("LLM_API_KEY") ? "llm" : "offline";
  }

  private async chat(system: string, user: string, json: boolean): Promise<string> {
    const base = this.cfg.get<string>("LLM_BASE_URL") ?? "https://api.groq.com/openai/v1";
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.get<string>("LLM_API_KEY")}` },
      body: JSON.stringify({
        model: this.cfg.get<string>("LLM_MODEL") ?? "openai/gpt-oss-120b",
        temperature: 0.3,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`LLM ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = (await res.json()) as { choices: { message: { content: string } }[] };
    return data.choices[0]?.message?.content ?? "";
  }

  async analyze(resume: string, description: string, lang: Lang = "ky"): Promise<Analysis> {
    if (this.mode === "offline") return heuristicAnalysis(resume, description, lang);
    try {
      const raw = await this.chat(
        `You are a technical recruiter. Compare a candidate resume with a job vacancy. Reply ONLY with JSON:
{"match": 0-100, "summary": "one sentence in ${LANG_NAME[lang]}", "requirements": [{"name": "short skill/requirement", "status": "match"|"partial"|"missing", "proof": "evidence from the resume in ${LANG_NAME[lang]}, or why missing"}], "tips": ["up to 3 concrete resume improvements in ${LANG_NAME[lang]}"]}
Use only facts present in the resume. Never invent experience. At most 8 requirements.`,
        `RESUME:\n${resume.slice(0, 6000)}\n\nVACANCY:\n${description.slice(0, 6000)}`,
        true,
      );
      const j = JSON.parse(raw) as Analysis;
      const statuses = new Set(["match", "partial", "missing"]);
      return {
        match: Math.max(0, Math.min(100, Math.round(Number(j.match) || 0))),
        summary: String(j.summary ?? "").slice(0, 400),
        requirements: (Array.isArray(j.requirements) ? j.requirements : [])
          .filter((r) => r && statuses.has(r.status))
          .slice(0, 8)
          .map((r) => ({ name: String(r.name).slice(0, 80), status: r.status, proof: String(r.proof ?? "").slice(0, 200) })),
        tips: (Array.isArray(j.tips) ? j.tips : []).slice(0, 3).map((t) => String(t).slice(0, 300)),
      };
    } catch (e) {
      this.log.warn(`LLM analysis failed, using offline mode: ${(e as Error).message}`);
      return heuristicAnalysis(resume, description, lang);
    }
  }

  async letter(opts: { lang: Lang; tone: string; name: string; resume: string; role: string; company: string; description: string }) {
    const { lang, tone, name, resume, role, company, description } = opts;
    if (this.mode === "offline") return heuristicLetter(lang, name, resume, role, company, description);
    try {
      const text = await this.chat(
        `Write a cover letter in ${LANG_NAME[lang]}. Tone: ${tone}. 150-220 words, plain text, no markdown, no placeholders.
Use ONLY facts from the resume; never invent companies, numbers or skills. Mention the company by name. Sign with the candidate's name.`,
        `CANDIDATE: ${name}\nRESUME:\n${resume.slice(0, 6000)}\n\nROLE: ${role} at ${company}\nVACANCY:\n${description.slice(0, 5000)}`,
        false,
      );
      return text.trim();
    } catch (e) {
      this.log.warn(`LLM letter failed, using offline mode: ${(e as Error).message}`);
      return heuristicLetter(lang, name, resume, role, company, description);
    }
  }

  async questions(opts: { resume: string; role: string; company: string; description: string; lang?: Lang }): Promise<DraftQuestion[]> {
    const { resume, role, company, description } = opts;
    const lang = opts.lang ?? "ky";
    const fallback = () => heuristicQuestions(resume, role, company, description, lang);
    if (this.mode === "offline") return fallback();
    try {
      const raw = await this.chat(
        `You are a senior interviewer preparing a candidate. Reply ONLY with JSON:
{"questions":[{"kind":"tech"|"behavioral"|"company","topic":"short topic","question":"question in ${LANG_NAME[lang]}","hint":"what a strong answer covers, in ${LANG_NAME[lang]}; for tech start with '${KEYS_PREFIX[lang]}: ' followed by 3-5 comma-separated key terms"}]}
Exactly 10 questions: 1 intro, 5 technical based on the vacancy requirements (prefer ones where the resume is weak or partial), 2 behavioral (STAR) that reference the candidate's real projects, 2 about the company/role. Use only facts from the resume.`,
        `RESUME:\n${resume.slice(0, 5000)}\n\nROLE: ${role} at ${company}\nVACANCY:\n${description.slice(0, 5000)}`,
        true,
      );
      const kinds = new Set(["tech", "behavioral", "company"]);
      const list = ((JSON.parse(raw) as { questions?: DraftQuestion[] }).questions ?? [])
        .filter((q) => q && kinds.has(q.kind) && typeof q.question === "string" && q.question.trim())
        .slice(0, 12)
        .map((q) => ({ kind: q.kind as QuestionKind, topic: String(q.topic ?? "").slice(0, 80), question: q.question.slice(0, 600), hint: String(q.hint ?? "").slice(0, 600) }));
      return list.length >= 4 ? list : fallback();
    } catch (e) {
      this.log.warn(`LLM questions failed, using offline mode: ${(e as Error).message}`);
      return fallback();
    }
  }

  async feedback(q: { kind: QuestionKind; question: string; hint: string }, answer: string, resume: string, lang: Lang = "ky"): Promise<Feedback> {
    const fallback = () => heuristicFeedback(q, answer, resume, lang);
    if (this.mode === "offline") return fallback();
    try {
      const raw = await this.chat(
        `You are a friendly but honest interview coach. Evaluate the candidate's answer. Reply ONLY with JSON:
{"score":0-100,"good":["up to 3 strengths, ${LANG_NAME[lang]}"],"improve":["up to 3 concrete improvements, ${LANG_NAME[lang]}"],"sample":"a better version of the answer in ${LANG_NAME[lang]}, 60-120 words, using only facts from the answer and resume"}
For technical questions judge correctness and depth. For behavioral ones judge STAR structure and measurable results.`,
        `QUESTION (${q.kind}): ${q.question}\nHINT: ${q.hint}\n\nANSWER:\n${answer.slice(0, 4000)}\n\nRESUME:\n${resume.slice(0, 3000)}`,
        true,
      );
      const j = JSON.parse(raw) as Feedback;
      return {
        score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))),
        good: (Array.isArray(j.good) ? j.good : []).slice(0, 3).map((x) => String(x).slice(0, 300)),
        improve: (Array.isArray(j.improve) ? j.improve : []).slice(0, 3).map((x) => String(x).slice(0, 300)),
        sample: j.sample ? String(j.sample).slice(0, 1200) : undefined,
      };
    } catch (e) {
      this.log.warn(`LLM feedback failed, using offline mode: ${(e as Error).message}`);
      return fallback();
    }
  }
}
