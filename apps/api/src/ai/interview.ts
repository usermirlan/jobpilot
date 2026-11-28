import type { Feedback, QuestionKind } from "../db/schema";
import { extractSkills } from "./heuristics";

export type DraftQuestion = { kind: QuestionKind; topic: string; question: string; hint: string };

/** Offline question bank. `keys` are the concepts a strong answer usually mentions. */
const TECH: Record<string, { q: string; keys: string[] }[]> = {
  Python: [
    { q: "Python'до list менен tuple'дун айырмасы эмнеде жана качан кайсынысын колдоносуң?", keys: ["mutable", "immutable", "hash", "dict"] },
    { q: "Генератор деген эмне? yield кандай иштейт жана эмне үчүн эс тутумду үнөмдөйт?", keys: ["yield", "lazy", "iterator", "memory"] },
    { q: "GIL деген эмне жана ал async, threading, multiprocessing тандоосуна кантип таасир этет?", keys: ["gil", "thread", "process", "i/o", "cpu"] },
  ],
  FastAPI: [
    { q: "FastAPI'де Depends (dependency injection) эмне үчүн керек? Өз долбооруңдан мисал келтир.", keys: ["depends", "session", "auth", "reuse"] },
    { q: "async def менен жөн def endpoint'тин айырмасы эмнеде? Качан async колдонбош керек?", keys: ["event loop", "await", "blocking", "threadpool"] },
    { q: "Pydantic модели валидацияда кандай роль ойнойт? Response model эмне үчүн керек?", keys: ["pydantic", "validation", "schema", "response"] },
  ],
  Django: [
    { q: "Django ORM'до N+1 көйгөйү деген эмне жана аны select_related / prefetch_related менен кантип чечесиң?", keys: ["n+1", "select_related", "prefetch_related", "join"] },
    { q: "Django'дагы middleware кантип иштейт? Өзүң жазган же колдонгон мисал айт.", keys: ["request", "response", "middleware", "order"] },
  ],
  "Django REST Framework": [
    { q: "DRF'те serializer менен ViewSet'тин ролу кандай? Permissions'ти кантип жазасың?", keys: ["serializer", "viewset", "permission", "validation"] },
  ],
  PostgreSQL: [
    { q: "Индекс деген эмне? Кайсы учурда индекс сурамды тездетпей, тескерисинче жайлатат?", keys: ["b-tree", "index", "write", "explain"] },
    { q: "Транзакция жана ACID деген эмне? Изоляция деңгээлдеринин бирин түшүндүр.", keys: ["atomic", "isolation", "commit", "rollback"] },
  ],
  SQL: [{ q: "JOIN түрлөрүн (INNER, LEFT) мисал менен түшүндүр. GROUP BY менен HAVING'дин айырмасы эмнеде?", keys: ["inner", "left", "group by", "having"] }],
  MySQL: [{ q: "MySQL'де InnoDB'нин артыкчылыгы эмнеде? Индекстерди кантип тандайсың?", keys: ["innodb", "transaction", "index", "lock"] }],
  Redis: [
    { q: "Redis'ти кайсы максаттарда колдондуң: кэш, кезек, сессия? TTL жана кэшти жаңылоо көйгөйүн кантип чечесиң?", keys: ["cache", "ttl", "invalidation", "queue"] },
  ],
  Celery: [
    { q: "Celery кантип иштейт: broker, worker, result backend? Тапшырма ийгиликсиз болсо эмне кыласың?", keys: ["broker", "worker", "retry", "idempotent"] },
  ],
  RabbitMQ: [{ q: "Message queue эмне үчүн керек? RabbitMQ'дагы exchange жана queue'нун айырмасы эмнеде?", keys: ["exchange", "queue", "ack", "async"] }],
  Kafka: [{ q: "Kafka'дагы topic, partition жана consumer group түшүнүктөрүн түшүндүр.", keys: ["topic", "partition", "consumer group", "offset"] }],
  Docker: [
    { q: "Docker image менен container'дин айырмасы эмнеде? Dockerfile'ды кичирейтүү үчүн эмне кыласың?", keys: ["image", "container", "layer", "multi-stage"] },
    { q: "docker compose'ду долбоордо кантип колдондуң? Сервистер бири-бирин кантип табат?", keys: ["compose", "network", "volume", "service"] },
  ],
  Kubernetes: [{ q: "Kubernetes'те Pod, Deployment жана Service эмне? Docker Compose'дон айырмасы кандай?", keys: ["pod", "deployment", "service", "scaling"] }],
  "CI/CD": [{ q: "CI/CD pipeline'ды кантип курат элең? Кайсы кадамдар милдеттүү: тест, lint, build, deploy?", keys: ["test", "build", "deploy", "pipeline"] }],
  Git: [{ q: "git merge менен git rebase'дин айырмасы эмнеде? Конфликтти кантип чечесиң?", keys: ["merge", "rebase", "conflict", "history"] }],
  Linux: [{ q: "Linux'та процессти кантип табасың жана токтотосуң? Логдорду кантип карайсың?", keys: ["ps", "kill", "grep", "journalctl"] }],
  "REST API": [
    { q: "Жакшы REST API кандай болот? HTTP методдору, статус коддору жана идемпотенттүүлүк жөнүндө айт.", keys: ["get", "post", "status", "idempotent"] },
  ],
  GraphQL: [{ q: "GraphQL REST'тен эмнеси менен айырмаланат? Анын кемчиликтери кайсы?", keys: ["schema", "query", "over-fetching", "n+1"] }],
  WebSocket: [{ q: "WebSocket HTTP'дан эмнеси менен айырмаланат? Аны кайсы долбоордо колдондуң?", keys: ["persistent", "real-time", "bidirectional", "connection"] }],
  "Node.js": [{ q: "Node.js'тин event loop'у кантип иштейт? Эмне үчүн CPU-оор иш аны бөгөттөйт?", keys: ["event loop", "non-blocking", "callback", "worker"] }],
  NestJS: [{ q: "NestJS'теги module, provider жана guard эмне? Dependency injection кантип иштейт?", keys: ["module", "provider", "guard", "injection"] }],
  TypeScript: [{ q: "TypeScript'те interface менен type'тын айырмасы эмнеде? Generics'ти мисал менен түшүндүр.", keys: ["interface", "type", "generic", "union"] }],
  JavaScript: [{ q: "JavaScript'те closure деген эмне? Promise менен async/await'тин байланышы кандай?", keys: ["closure", "scope", "promise", "await"] }],
  React: [
    { q: "React'те useEffect качан иштейт? Dependency массиви эмне үчүн маанилүү?", keys: ["render", "dependency", "cleanup", "state"] },
    { q: "React компонентинин ашыкча кайра рендерин кантип азайтасың?", keys: ["memo", "usememo", "usecallback", "key"] },
  ],
  "Next.js": [{ q: "Next.js'те Server Component менен Client Component'тин айырмасы эмнеде? SSR эмне берет?", keys: ["server", "client", "ssr", "hydration"] }],
  Vue: [{ q: "Vue'дагы reactivity кантип иштейт? computed менен watch'тун айырмасы эмнеде?", keys: ["reactive", "computed", "watch", "ref"] }],
  AWS: [{ q: "AWS'тин кайсы сервистерин билесиң (EC2, S3, RDS)? Кичине долбоорду кайда жайгаштырмаксың?", keys: ["ec2", "s3", "rds", "iam"] }],
  "Тесттер (pytest/jest)": [
    { q: "Кандай тесттерди жазасың: unit, integration, e2e? Mock'ту качан колдонуу керек жана качан керек эмес?", keys: ["unit", "integration", "mock", "fixture"] },
  ],
};

const BEHAVIORAL: { q: string; hint: string }[] = [
  { q: "Өзүң жөнүндө кыскача айтып берчи: ким элең, эмне менен алектенесиң жана бул ролго эмне үчүн келдиң?", hint: "60–90 секунд: учурдагы стек → эң күчтүү долбоор → эмне үчүн ушул компания." },
  { q: "Эң татаал техникалык көйгөйүң жөнүндө айт. Аны кантип чечтиң?", hint: "STAR: кырдаал, тапшырма, сенин аракетиң, натыйжа (сан менен)." },
  { q: "Билбеген технологияны тез үйрөнүүгө туура келген учурду айтып бер.", hint: "Канча убакытта, кантип үйрөндүң, акыры эмне жасадың." },
  { q: "Команда же кардар менен пикир келишпестик болгон учур болдубу? Кантип чечтиң?", hint: "Сылык, факт менен; жыйынтыкта эмне өзгөрдү." },
  { q: "Ката кетирип, аны оңдогон учуруң жөнүндө айт. Андан эмне үйрөндүң?", hint: "Катаны мойнуна алуу + кайталанбашы үчүн эмне кылдың (тест, процесс)." },
];

const COMPANY = (company: string, role: string) => [
  { q: `Эмне үчүн дал ушул ${company} компаниясын тандадың?`, hint: "Компаниянын продуктун, стегин же миссиясын ата. Жалпы сөздөрдөн качкыла." },
  { q: `${role} ролунда биринчи 3 айда эмнеге жетишүүнү пландайсың?`, hint: "1-ай: кодбазаны үйрөнүү; 2-ай: кичине тапшырмалар; 3-ай: өз алдынча фича." },
  { q: "Бизге кандай суроолоруң бар?", hint: "Даяр 2–3 суроо: команда, код-ревью процесси, онбординг, өсүү мүмкүнчүлүгү." },
];

export function heuristicQuestions(resume: string, role: string, company: string, description: string): DraftQuestion[] {
  const skills = extractSkills(`${role}\n${description}`).map((s) => s.name);
  const tech: DraftQuestion[] = [];
  // first question per skill, then second ones, until we have 5
  for (let round = 0; round < 3 && tech.length < 5; round++) {
    for (const s of skills) {
      const q = TECH[s]?.[round];
      if (q && tech.length < 5) tech.push({ kind: "tech", topic: s, question: q.q, hint: `Негизги түшүнүктөр: ${q.keys.join(", ")}` });
    }
  }
  if (tech.length < 3) {
    for (const s of ["REST API", "Git", "PostgreSQL"]) {
      if (tech.length >= 3) break;
      if (!tech.some((t) => t.topic === s)) tech.push({ kind: "tech", topic: s, question: TECH[s][0].q, hint: `Негизги түшүнүктөр: ${TECH[s][0].keys.join(", ")}` });
    }
  }
  const projects = projectNames(resume);
  const beh = BEHAVIORAL.slice(0, 3).map((b) => ({
    kind: "behavioral" as const,
    topic: "Жүрүм-турум",
    question: b.q,
    hint: projects.length ? `${b.hint} Мисал үчүн: ${projects.slice(0, 2).join(", ")}.` : b.hint,
  }));
  const comp = COMPANY(company, role).slice(0, 2).map((c) => ({ kind: "company" as const, topic: company, question: c.q, hint: c.hint }));
  return [...beh.slice(0, 1), ...tech, ...beh.slice(1), ...comp];
}

export function projectNames(resume: string) {
  return resume
    .split("\n")
    .map((l) => l.trim().replace(/^[•\-*]\s*/, ""))
    .filter((l) => /\s[—–-]\s/.test(l))
    .map((l) => l.split(/\s[—–-]\s/)[0].trim())
    .filter((n) => n.length > 1 && n.length < 40 && !/\s{2,}/.test(n) && n.split(" ").length <= 3)
    .slice(1); // first line is usually the candidate's name
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

export function heuristicFeedback(q: { kind: QuestionKind; hint: string; question: string }, answer: string, resume: string): Feedback {
  const a = norm(answer);
  const words = answer.split(/\s+/).filter(Boolean).length;
  const good: string[] = [];
  const improve: string[] = [];
  let score = 0;

  // length
  if (words < 20) improve.push("Жооп өтө кыска. Маекте 40–150 сөз (1–2 мүнөт) жакшы угулат.");
  else if (words > 260) { improve.push("Жооп узун болуп кетти. Негизги ойду биринчи сүйлөмгө чыгар, деталдарды суроо болсо айт."); score += 10; }
  else { good.push(`Көлөмү ылайыктуу (${words} сөз).`); score += 20; }

  const hasNumber = /\d/.test(answer);
  const projects = projectNames(resume).filter((p) => a.includes(norm(p)));

  if (q.kind === "tech") {
    const keys = (q.hint.match(/Негизги түшүнүктөр:\s*(.+)$/)?.[1] ?? "").split(",").map((k) => norm(k.trim())).filter(Boolean);
    const hit = keys.filter((k) => a.includes(k));
    const miss = keys.filter((k) => !a.includes(k));
    score += keys.length ? Math.round((hit.length / keys.length) * 50) : 25;
    if (hit.length) good.push(`Негизги түшүнүктөр айтылды: ${hit.join(", ")}.`);
    if (miss.length) improve.push(`Булар жөнүндө да айт: ${miss.join(", ")}.`);
    if (projects.length || /мисал|example|например|долбоор|проект/.test(a)) { score += 20; good.push("Практикалык мисал бар — бул күчтүү."); }
    else improve.push("Өз долбооруңдан бир мисал кош: \"FlowForge'до мен муну ... үчүн колдондум\".");
    if (hasNumber) score += 10;
  } else {
    const star = {
      situation: /кырдаал|учурда|болгон|когда|ситуац|situation|при /.test(a),
      action: /мен .*(кылдым|жаздым|чечтим|колдондум|үйрөндүм|түздүм)|я сделал|я написал|i (built|wrote|did|fixed|used)/.test(a),
      result: /натыйжа|жыйынтык|итог|результат|result|натыйжада|акыры/.test(a),
    };
    const parts = Object.values(star).filter(Boolean).length;
    score += parts * 13;
    if (parts === 3) good.push("STAR түзүлүшү сакталган: кырдаал → аракет → натыйжа.");
    else {
      if (!star.situation) improve.push("Кырдаалды бир сүйлөм менен баштап бер: качан, кайсы долбоордо.");
      if (!star.action) improve.push("\"Мен\" деп өзүңдүн конкреттүү аракетиңди айт (\"биз\" эмес).");
      if (!star.result) improve.push("Натыйжа менен бүтүр: эмне өзгөрдү, эмнени үйрөндүң.");
    }
    if (hasNumber) { score += 15; good.push("Сан менен далил бар."); } else improve.push("Бир сан кош: убакыт, тесттер, колдонуучулар, ылдамдык.");
    if (projects.length) { score += 7; good.push(`Долбоорго шилтеме: ${projects.join(", ")}.`); }
    if (q.kind === "company" && words >= 20) score += 5;
  }

  score = Math.max(5, Math.min(100, score));
  return { score, good: good.slice(0, 3), improve: improve.slice(0, 3) };
}
