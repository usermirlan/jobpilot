import type { Lang } from "../common/lang";
import type { Analysis, RequirementCheck } from "../db/schema";

/** Offline analyser: finds known skills in the vacancy and checks them against the resume. */
const SKILLS: { name: string; re: RegExp; group?: string }[] = [
  { name: "Python", re: /\bpython\b/i },
  { name: "Django", re: /\bdjango\b/i },
  { name: "Django REST Framework", re: /\b(drf|django rest)\b/i },
  { name: "FastAPI", re: /\bfast ?api\b/i },
  { name: "Flask", re: /\bflask\b/i },
  { name: "Node.js", re: /\bnode(\.js|js)?\b/i },
  { name: "NestJS", re: /\bnest(\.js|js)?\b/i },
  { name: "TypeScript", re: /\btypescript\b|\bts\b/i },
  { name: "JavaScript", re: /\bjavascript\b|\bjs\b/i },
  { name: "React", re: /\breact\b/i },
  { name: "Next.js", re: /\bnext(\.js|js)\b/i },
  { name: "Vue", re: /\bvue(\.js)?\b/i },
  { name: "PostgreSQL", re: /\bpostgre(s|sql)?\b/i },
  { name: "MySQL", re: /\bmysql\b/i },
  { name: "SQL", re: /\bsql\b/i },
  { name: "Redis", re: /\bredis\b/i },
  { name: "Celery", re: /\bcelery\b/i },
  { name: "RabbitMQ", re: /\brabbit ?mq\b/i },
  { name: "Kafka", re: /\bkafka\b/i },
  { name: "Docker", re: /\bdocker\b/i },
  { name: "Kubernetes", re: /\b(kubernetes|k8s)\b/i },
  { name: "CI/CD", re: /\bci ?\/ ?cd\b|github actions|gitlab ci/i },
  { name: "Git", re: /\bgit\b/i },
  { name: "Linux", re: /\blinux\b/i },
  { name: "AWS", re: /\baws\b|amazon web services/i },
  { name: "REST API", re: /\brest(ful)?\b/i },
  { name: "GraphQL", re: /\bgraphql\b/i },
  { name: "WebSocket", re: /\bweb ?sockets?\b/i },
  { name: "Tests (pytest/jest)", re: /\b(pytest|jest|unit ?test|тест)/i },
  { name: "English", re: /\benglish\b|англи/i },
];

export function extractSkills(text: string) {
  const found = SKILLS.filter((s) => s.re.test(text));
  // "SQL" is implied by PostgreSQL/MySQL, "JavaScript" by TypeScript when both match
  const names = new Set(found.map((s) => s.name));
  return found.filter((s) => !((s.name === "SQL" && (names.has("PostgreSQL") || names.has("MySQL"))) || (s.name === "JavaScript" && names.has("TypeScript"))));
}

function proofLine(resume: string, re: RegExp) {
  // prefer a project line (not the bare "stack" list), then cut a short window around the match
  const lines = resume.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const hits = lines.filter((l) => re.test(l));
  if (!hits.length) return "";
  const line = hits.find((l) => !/^(стек|stack|skills|навыки|frontend|backend)\s*:/i.test(l)) ?? hits[0];
  const m = line.match(re);
  if (!m || m.index === undefined || line.length <= 110) return line.replace(/\s+/g, " ");
  const head = line.split(/\s[—–-]\s|:/)[0];
  const from = Math.max(0, m.index - 35);
  const piece = line.slice(from, m.index + m[0].length + 45).trim();
  const prefix = head.length < 40 && from > head.length ? `${head}: ` : "";
  return `${prefix}${from > 0 ? "…" : ""}${piece}…`.replace(/\s+/g, " ");
}

const SKILL_LABEL: Record<string, Record<Lang, string>> = {
  "Tests (pytest/jest)": { ky: "Тесттер (pytest/jest)", ru: "Тесты (pytest/jest)", en: "Tests (pytest/jest)" },
  English: { ky: "Англис тили", ru: "Английский язык", en: "English" },
};
export const skillLabel = (name: string, lang: Lang) => SKILL_LABEL[name]?.[lang] ?? name;

const A = {
  ky: {
    related: "Жакын тажрыйба",
    notInResume: "Резюмеде көрсөтүлгөн эмес",
    tipPartial: (x: string) => `${x} боюнча жакын тажрыйбаңды резюмеде ачык жаз.`,
    tipMissing: (x: string) => `${x} жок. Эгер аз да болсо колдонгон болсоң, долбоордун сүрөттөмөсүнө кош.`,
    tipNumbers: "Ар бир долбоорго бир сан кош: тесттердин саны, колдонуучулар же ылдамдык.",
    summary: (n: number, m: number, p: number) => `${n} талаптын ${m}и толук дал келет${p ? `, ${p}и жарым-жартылай` : ""}.`,
    empty: "Вакансиядан белгилүү технологиялар табылган жок, текстти толугураак кой.",
  },
  ru: {
    related: "Близкий опыт",
    notInResume: "Не указано в резюме",
    tipPartial: (x: string) => `Явно опишите в резюме близкий опыт по ${x}.`,
    tipMissing: (x: string) => `Нет: ${x}. Если хоть немного использовали, добавьте в описание проекта.`,
    tipNumbers: "Добавьте к каждому проекту цифру: число тестов, пользователей или скорость.",
    summary: (n: number, m: number, p: number) => `Из ${n} требований полностью совпадает ${m}${p ? `, частично — ${p}` : ""}.`,
    empty: "В вакансии не найдено известных технологий, вставьте текст полностью.",
  },
  en: {
    related: "Related experience",
    notInResume: "Not mentioned in the resume",
    tipPartial: (x: string) => `Spell out your related experience with ${x} in the resume.`,
    tipMissing: (x: string) => `Missing: ${x}. If you have used it even a little, add it to a project description.`,
    tipNumbers: "Add one number to every project: tests, users or speed.",
    summary: (n: number, m: number, p: number) => `${m} of ${n} requirements fully match${p ? `, ${p} partially` : ""}.`,
    empty: "No known technologies found in the vacancy, paste the full text.",
  },
} satisfies Record<Lang, unknown>;

export function heuristicAnalysis(resume: string, description: string, lang: Lang = "ky"): Analysis {
  const t = A[lang];
  const skills = extractSkills(description);
  const requirements: RequirementCheck[] = skills.slice(0, 10).map((s) => {
    const name = skillLabel(s.name, lang);
    const proof = proofLine(resume, s.re);
    if (proof) return { name, status: "match", proof };
    // partial credit for close relatives
    const related: Record<string, RegExp> = {
      Kubernetes: /\bdocker\b/i, "CI/CD": /\bdocker\b|deploy|деплой/i, MySQL: /postgre/i, Flask: /fast ?api|django/i,
      Vue: /react/i, AWS: /render|vercel|heroku/i, RabbitMQ: /redis|celery/i, Kafka: /redis|celery/i,
    };
    const rel = related[s.name];
    const relProof = rel ? proofLine(resume, rel) : "";
    return relProof ? { name, status: "partial", proof: `${t.related}: ${relProof}` } : { name, status: "missing", proof: t.notInResume };
  });
  const score = requirements.length
    ? Math.round((requirements.reduce((a, r) => a + (r.status === "match" ? 1 : r.status === "partial" ? 0.5 : 0), 0) / requirements.length) * 100)
    : 50;
  const missing = requirements.filter((r) => r.status === "missing").map((r) => r.name);
  const partial = requirements.filter((r) => r.status === "partial").map((r) => r.name);
  const tips: string[] = [];
  if (partial.length) tips.push(t.tipPartial(partial.join(", ")));
  if (missing.length) tips.push(t.tipMissing(missing.slice(0, 3).join(", ")));
  tips.push(t.tipNumbers);
  const matched = requirements.filter((r) => r.status === "match").length;
  return {
    match: score,
    summary: requirements.length ? t.summary(requirements.length, matched, partial.length) : t.empty,
    requirements,
    tips: tips.slice(0, 3),
  };
}

const LETTER = {
  ky: (n: string, role: string, co: string, skills: string, hl: string) =>
    `Саламатсызбы, ${co} командасы!\n\n${role} орунуна арыз берип жатам. ${skills ? `Менин негизги стегим — ${skills}, ` : ""}бул вакансиядагы талаптарга дал келет.\n\n${hl ? `Тажрыйбамдан: ${hl}\n\n` : ""}${co} компаниясынын долбоорлоруна салым кошууга кызыкдармын жана маекте тажрыйбам тууралуу кененирээк айтып берүүгө даярмын.\n\nУбакыт бөлгөнүңүз үчүн рахмат!\n${n}`,
  ru: (n: string, role: string, co: string, skills: string, hl: string) =>
    `Здравствуйте, команда ${co}!\n\nОткликаюсь на позицию ${role}. ${skills ? `Мой основной стек — ${skills}, что совпадает с требованиями вакансии.` : ""}\n\n${hl ? `Из опыта: ${hl}\n\n` : ""}Мне интересно внести вклад в проекты ${co}, и я буду рад подробнее рассказать о своём опыте на собеседовании.\n\nСпасибо за ваше время!\n${n}`,
  en: (n: string, role: string, co: string, skills: string, hl: string) =>
    `Hello ${co} team,\n\nI'm applying for the ${role} position. ${skills ? `My core stack is ${skills}, which matches what you're looking for.` : ""}\n\n${hl ? `From my experience: ${hl}\n\n` : ""}I'd love to contribute to ${co}'s work and would be glad to walk you through my projects in an interview.\n\nThank you for your time!\n${n}`,
};

export function heuristicLetter(lang: "ky" | "ru" | "en", name: string, resume: string, role: string, company: string, description: string) {
  const common = extractSkills(description).filter((s) => s.re.test(resume)).map((s) => skillLabel(s.name, lang)).slice(0, 5).join(", ");
  const lines = resume.split("\n").map((l) => l.trim()).filter((l) => l.length > 30);
  const projects = lines.filter((l) => /\s[—–-]\s/.test(l) && !/developer|разработчик|программист/i.test(l.split(/\s[—–-]\s/)[1] ?? ""));
  const ranked = projects.map((l) => ({ l, n: extractSkills(description).filter((sk) => sk.re.test(l)).length })).sort((a, b) => b.n - a.n);
  const hl = ranked.slice(0, 2).map((x) => x.l.replace(/[.;]$/, "")).join("; ").slice(0, 300);
  return LETTER[lang](name, role, company, common, hl);
}
