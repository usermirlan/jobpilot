import type { Lang } from "../common/lang";
import type { Feedback, QuestionKind } from "../db/schema";
import { extractSkills, skillLabel } from "./heuristics";

export type DraftQuestion = { kind: QuestionKind; topic: string; question: string; hint: string };
type L = Record<Lang, string>;

/** Offline question bank. `keys` are the concepts a strong answer usually mentions (kept in English: they are tech terms). */
const TECH: Record<string, { q: L; keys: string[] }[]> = {
  Python: [
    { q: { ky: "Python'до list менен tuple'дун айырмасы эмнеде жана качан кайсынысын колдоносуң?", ru: "Чем list отличается от tuple в Python и когда что использовать?", en: "What is the difference between a list and a tuple in Python, and when do you use each?" }, keys: ["mutable", "immutable", "hash", "dict"] },
    { q: { ky: "Генератор деген эмне? yield кандай иштейт жана эмне үчүн эс тутумду үнөмдөйт?", ru: "Что такое генератор? Как работает yield и почему он экономит память?", en: "What is a generator? How does yield work and why does it save memory?" }, keys: ["yield", "lazy", "iterator", "memory"] },
    { q: { ky: "GIL деген эмне жана ал async, threading, multiprocessing тандоосуна кантип таасир этет?", ru: "Что такое GIL и как он влияет на выбор между async, threading и multiprocessing?", en: "What is the GIL and how does it affect choosing between async, threading and multiprocessing?" }, keys: ["gil", "thread", "process", "i/o", "cpu"] },
  ],
  FastAPI: [
    { q: { ky: "FastAPI'де Depends (dependency injection) эмне үчүн керек? Өз долбооруңдан мисал келтир.", ru: "Зачем в FastAPI нужен Depends (dependency injection)? Приведите пример из своего проекта.", en: "Why use Depends (dependency injection) in FastAPI? Give an example from your project." }, keys: ["depends", "session", "auth", "reuse"] },
    { q: { ky: "async def менен жөн def endpoint'тин айырмасы эмнеде? Качан async колдонбош керек?", ru: "Чем async def эндпоинт отличается от обычного def? Когда async не нужен?", en: "How does an async def endpoint differ from a plain def one? When should you avoid async?" }, keys: ["event loop", "await", "blocking", "threadpool"] },
    { q: { ky: "Pydantic модели валидацияда кандай роль ойнойт? Response model эмне үчүн керек?", ru: "Какую роль играют модели Pydantic в валидации? Зачем нужен response model?", en: "What role do Pydantic models play in validation? Why use a response model?" }, keys: ["pydantic", "validation", "schema", "response"] },
  ],
  Django: [
    { q: { ky: "Django ORM'до N+1 көйгөйү деген эмне жана аны select_related / prefetch_related менен кантип чечесиң?", ru: "Что такое проблема N+1 в Django ORM и как её решить через select_related / prefetch_related?", en: "What is the N+1 problem in the Django ORM and how do select_related / prefetch_related fix it?" }, keys: ["n+1", "select_related", "prefetch_related", "join"] },
    { q: { ky: "Django'дагы middleware кантип иштейт? Өзүң жазган же колдонгон мисал айт.", ru: "Как работает middleware в Django? Приведите пример, который вы писали или использовали.", en: "How does middleware work in Django? Give an example you wrote or used." }, keys: ["request", "response", "middleware", "order"] },
  ],
  "Django REST Framework": [
    { q: { ky: "DRF'те serializer менен ViewSet'тин ролу кандай? Permissions'ти кантип жазасың?", ru: "Какова роль serializer и ViewSet в DRF? Как вы пишете permissions?", en: "What are the roles of serializers and ViewSets in DRF? How do you write permissions?" }, keys: ["serializer", "viewset", "permission", "validation"] },
  ],
  PostgreSQL: [
    { q: { ky: "Индекс деген эмне? Кайсы учурда индекс сурамды тездетпей, тескерисинче жайлатат?", ru: "Что такое индекс? Когда индекс не ускоряет, а замедляет работу?", en: "What is an index? When does an index slow things down instead of speeding them up?" }, keys: ["b-tree", "index", "write", "explain"] },
    { q: { ky: "Транзакция жана ACID деген эмне? Изоляция деңгээлдеринин бирин түшүндүр.", ru: "Что такое транзакция и ACID? Объясните один из уровней изоляции.", en: "What are transactions and ACID? Explain one isolation level." }, keys: ["atomic", "isolation", "commit", "rollback"] },
  ],
  SQL: [{ q: { ky: "JOIN түрлөрүн (INNER, LEFT) мисал менен түшүндүр. GROUP BY менен HAVING'дин айырмасы эмнеде?", ru: "Объясните типы JOIN (INNER, LEFT) на примере. Чем GROUP BY отличается от HAVING?", en: "Explain JOIN types (INNER, LEFT) with an example. How does GROUP BY differ from HAVING?" }, keys: ["inner", "left", "group by", "having"] }],
  MySQL: [{ q: { ky: "MySQL'де InnoDB'нин артыкчылыгы эмнеде? Индекстерди кантип тандайсың?", ru: "В чём преимущества InnoDB в MySQL? Как вы выбираете индексы?", en: "What are the advantages of InnoDB in MySQL? How do you choose indexes?" }, keys: ["innodb", "transaction", "index", "lock"] }],
  Redis: [{ q: { ky: "Redis'ти кайсы максаттарда колдондуң: кэш, кезек, сессия? TTL жана кэшти жаңылоо көйгөйүн кантип чечесиң?", ru: "Для чего вы использовали Redis: кэш, очередь, сессии? Как решаете TTL и инвалидацию кэша?", en: "What have you used Redis for: cache, queue, sessions? How do you handle TTL and cache invalidation?" }, keys: ["cache", "ttl", "invalidation", "queue"] }],
  Celery: [{ q: { ky: "Celery кантип иштейт: broker, worker, result backend? Тапшырма ийгиликсиз болсо эмне кыласың?", ru: "Как устроен Celery: broker, worker, result backend? Что делать, если задача упала?", en: "How does Celery work: broker, worker, result backend? What do you do when a task fails?" }, keys: ["broker", "worker", "retry", "idempotent"] }],
  RabbitMQ: [{ q: { ky: "Message queue эмне үчүн керек? RabbitMQ'дагы exchange жана queue'нун айырмасы эмнеде?", ru: "Зачем нужна очередь сообщений? Чем exchange отличается от queue в RabbitMQ?", en: "Why use a message queue? How does an exchange differ from a queue in RabbitMQ?" }, keys: ["exchange", "queue", "ack", "async"] }],
  Kafka: [{ q: { ky: "Kafka'дагы topic, partition жана consumer group түшүнүктөрүн түшүндүр.", ru: "Объясните понятия topic, partition и consumer group в Kafka.", en: "Explain topics, partitions and consumer groups in Kafka." }, keys: ["topic", "partition", "consumer group", "offset"] }],
  Docker: [
    { q: { ky: "Docker image менен container'дин айырмасы эмнеде? Dockerfile'ды кичирейтүү үчүн эмне кыласың?", ru: "Чем Docker image отличается от container? Как уменьшить размер образа?", en: "How does a Docker image differ from a container? How do you make an image smaller?" }, keys: ["image", "container", "layer", "multi-stage"] },
    { q: { ky: "docker compose'ду долбоордо кантип колдондуң? Сервистер бири-бирин кантип табат?", ru: "Как вы использовали docker compose? Как сервисы находят друг друга?", en: "How did you use docker compose in a project? How do services find each other?" }, keys: ["compose", "network", "volume", "service"] },
  ],
  Kubernetes: [{ q: { ky: "Kubernetes'те Pod, Deployment жана Service эмне? Docker Compose'дон айырмасы кандай?", ru: "Что такое Pod, Deployment и Service в Kubernetes? Чем это отличается от Docker Compose?", en: "What are Pods, Deployments and Services in Kubernetes? How is it different from Docker Compose?" }, keys: ["pod", "deployment", "service", "scaling"] }],
  "CI/CD": [{ q: { ky: "CI/CD pipeline'ды кантип курат элең? Кайсы кадамдар милдеттүү: тест, lint, build, deploy?", ru: "Как бы вы построили CI/CD пайплайн? Какие шаги обязательны: тесты, lint, build, deploy?", en: "How would you build a CI/CD pipeline? Which steps are essential: tests, lint, build, deploy?" }, keys: ["test", "build", "deploy", "pipeline"] }],
  Git: [{ q: { ky: "git merge менен git rebase'дин айырмасы эмнеде? Конфликтти кантип чечесиң?", ru: "Чем git merge отличается от git rebase? Как вы решаете конфликты?", en: "How does git merge differ from git rebase? How do you resolve conflicts?" }, keys: ["merge", "rebase", "conflict", "history"] }],
  Linux: [{ q: { ky: "Linux'та процессти кантип табасың жана токтотосуң? Логдорду кантип карайсың?", ru: "Как в Linux найти и остановить процесс? Как смотреть логи?", en: "How do you find and stop a process in Linux? How do you read logs?" }, keys: ["ps", "kill", "grep", "journalctl"] }],
  "REST API": [{ q: { ky: "Жакшы REST API кандай болот? HTTP методдору, статус коддору жана идемпотенттүүлүк жөнүндө айт.", ru: "Каким должен быть хороший REST API? Расскажите про HTTP-методы, коды статусов и идемпотентность.", en: "What makes a good REST API? Talk about HTTP methods, status codes and idempotency." }, keys: ["get", "post", "status", "idempotent"] }],
  GraphQL: [{ q: { ky: "GraphQL REST'тен эмнеси менен айырмаланат? Анын кемчиликтери кайсы?", ru: "Чем GraphQL отличается от REST? Какие у него недостатки?", en: "How does GraphQL differ from REST? What are its downsides?" }, keys: ["schema", "query", "over-fetching", "n+1"] }],
  WebSocket: [{ q: { ky: "WebSocket HTTP'дан эмнеси менен айырмаланат? Аны кайсы долбоордо колдондуң?", ru: "Чем WebSocket отличается от HTTP? В каком проекте вы его использовали?", en: "How does WebSocket differ from HTTP? Which project did you use it in?" }, keys: ["persistent", "real-time", "bidirectional", "connection"] }],
  "Node.js": [{ q: { ky: "Node.js'тин event loop'у кантип иштейт? Эмне үчүн CPU-оор иш аны бөгөттөйт?", ru: "Как работает event loop в Node.js? Почему тяжёлые CPU-задачи его блокируют?", en: "How does the Node.js event loop work? Why does CPU-heavy work block it?" }, keys: ["event loop", "non-blocking", "callback", "worker"] }],
  NestJS: [{ q: { ky: "NestJS'теги module, provider жана guard эмне? Dependency injection кантип иштейт?", ru: "Что такое module, provider и guard в NestJS? Как работает dependency injection?", en: "What are modules, providers and guards in NestJS? How does dependency injection work?" }, keys: ["module", "provider", "guard", "injection"] }],
  TypeScript: [{ q: { ky: "TypeScript'те interface менен type'тын айырмасы эмнеде? Generics'ти мисал менен түшүндүр.", ru: "Чем interface отличается от type в TypeScript? Объясните generics на примере.", en: "How does an interface differ from a type in TypeScript? Explain generics with an example." }, keys: ["interface", "type", "generic", "union"] }],
  JavaScript: [{ q: { ky: "JavaScript'те closure деген эмне? Promise менен async/await'тин байланышы кандай?", ru: "Что такое замыкание в JavaScript? Как связаны Promise и async/await?", en: "What is a closure in JavaScript? How do Promises relate to async/await?" }, keys: ["closure", "scope", "promise", "await"] }],
  React: [
    { q: { ky: "React'те useEffect качан иштейт? Dependency массиви эмне үчүн маанилүү?", ru: "Когда срабатывает useEffect в React? Почему важен массив зависимостей?", en: "When does useEffect run in React? Why does the dependency array matter?" }, keys: ["render", "dependency", "cleanup", "state"] },
    { q: { ky: "React компонентинин ашыкча кайра рендерин кантип азайтасың?", ru: "Как уменьшить лишние ре-рендеры компонента React?", en: "How do you reduce unnecessary re-renders of a React component?" }, keys: ["memo", "usememo", "usecallback", "key"] },
  ],
  "Next.js": [{ q: { ky: "Next.js'те Server Component менен Client Component'тин айырмасы эмнеде? SSR эмне берет?", ru: "Чем Server Component отличается от Client Component в Next.js? Что даёт SSR?", en: "How do Server Components differ from Client Components in Next.js? What does SSR give you?" }, keys: ["server", "client", "ssr", "hydration"] }],
  Vue: [{ q: { ky: "Vue'дагы reactivity кантип иштейт? computed менен watch'тун айырмасы эмнеде?", ru: "Как работает реактивность во Vue? Чем computed отличается от watch?", en: "How does reactivity work in Vue? How does computed differ from watch?" }, keys: ["reactive", "computed", "watch", "ref"] }],
  AWS: [{ q: { ky: "AWS'тин кайсы сервистерин билесиң (EC2, S3, RDS)? Кичине долбоорду кайда жайгаштырмаксың?", ru: "Какие сервисы AWS вы знаете (EC2, S3, RDS)? Где бы вы разместили небольшой проект?", en: "Which AWS services do you know (EC2, S3, RDS)? Where would you host a small project?" }, keys: ["ec2", "s3", "rds", "iam"] }],
  "Tests (pytest/jest)": [{ q: { ky: "Кандай тесттерди жазасың: unit, integration, e2e? Mock'ту качан колдонуу керек жана качан керек эмес?", ru: "Какие тесты вы пишете: unit, integration, e2e? Когда стоит использовать mock, а когда нет?", en: "What tests do you write: unit, integration, e2e? When should you use mocks and when not?" }, keys: ["unit", "integration", "mock", "fixture"] }],
};

export const KEYS_PREFIX: L = { ky: "Негизги түшүнүктөр", ru: "Ключевые понятия", en: "Key concepts" };
const KEYS_RE = /(?:Негизги түшүнүктөр|Ключевые понятия|Key concepts):\s*(.+)$/;

const BEHAVIORAL: { q: L; hint: L }[] = [
  { q: { ky: "Өзүң жөнүндө кыскача айтып берчи: ким элең, эмне менен алектенесиң жана бул ролго эмне үчүн келдиң?", ru: "Расскажите кратко о себе: кто вы, чем занимаетесь и почему пришли на эту роль?", en: "Tell me briefly about yourself: who you are, what you do and why this role?" }, hint: { ky: "60–90 секунд: учурдагы стек → эң күчтүү долбоор → эмне үчүн ушул компания.", ru: "60–90 секунд: текущий стек → самый сильный проект → почему эта компания.", en: "60–90 seconds: current stack → strongest project → why this company." } },
  { q: { ky: "Эң татаал техникалык көйгөйүң жөнүндө айт. Аны кантип чечтиң?", ru: "Расскажите о самой сложной технической проблеме. Как вы её решили?", en: "Tell me about your hardest technical problem. How did you solve it?" }, hint: { ky: "STAR: кырдаал, тапшырма, сенин аракетиң, натыйжа (сан менен).", ru: "STAR: ситуация, задача, ваши действия, результат (с цифрой).", en: "STAR: situation, task, your action, result (with a number)." } },
  { q: { ky: "Билбеген технологияны тез үйрөнүүгө туура келген учурду айтып бер.", ru: "Расскажите, как вам пришлось быстро освоить незнакомую технологию.", en: "Tell me about a time you had to learn an unfamiliar technology quickly." }, hint: { ky: "Канча убакытта, кантип үйрөндүң, акыры эмне жасадың.", ru: "За какое время, как учили, что в итоге сделали.", en: "How long it took, how you learned, what you built in the end." } },
  { q: { ky: "Команда же кардар менен пикир келишпестик болгон учур болдубу? Кантип чечтиң?", ru: "Был ли у вас конфликт мнений с командой или заказчиком? Как вы его решили?", en: "Have you disagreed with a teammate or client? How did you resolve it?" }, hint: { ky: "Сылык, факт менен; жыйынтыкта эмне өзгөрдү.", ru: "Вежливо, с фактами; что изменилось в итоге.", en: "Calm and factual; what changed as a result." } },
  { q: { ky: "Ката кетирип, аны оңдогон учуруң жөнүндө айт. Андан эмне үйрөндүң?", ru: "Расскажите об ошибке, которую вы допустили и исправили. Чему она научила?", en: "Tell me about a mistake you made and fixed. What did you learn?" }, hint: { ky: "Катаны мойнуна алуу + кайталанбашы үчүн эмне кылдың (тест, процесс).", ru: "Признать ошибку + что сделали, чтобы она не повторилась (тесты, процесс).", en: "Own the mistake + what you did so it won't happen again (tests, process)." } },
];

const COMPANY = (company: string, role: string): { q: L; hint: L }[] => [
  { q: { ky: `Эмне үчүн дал ушул ${company} компаниясын тандадың?`, ru: `Почему именно ${company}?`, en: `Why ${company} specifically?` }, hint: { ky: "Компаниянын продуктун, стегин же миссиясын ата. Жалпы сөздөрдөн качкыла.", ru: "Назовите продукт, стек или миссию компании. Избегайте общих слов.", en: "Name the company's product, stack or mission. Avoid generic phrases." } },
  { q: { ky: `${role} ролунда биринчи 3 айда эмнеге жетишүүнү пландайсың?`, ru: `Чего вы планируете достичь в роли ${role} за первые 3 месяца?`, en: `What do you plan to achieve in the first 3 months as ${role}?` }, hint: { ky: "1-ай: кодбазаны үйрөнүү; 2-ай: кичине тапшырмалар; 3-ай: өз алдынча фича.", ru: "1-й месяц: изучить кодовую базу; 2-й: небольшие задачи; 3-й: самостоятельная фича.", en: "Month 1: learn the codebase; month 2: small tasks; month 3: ship a feature on your own." } },
];

const BEH_TOPIC: L = { ky: "Жүрүм-турум", ru: "Поведенческий", en: "Behavioral" };
const EXAMPLE: L = { ky: "Мисал үчүн", ru: "Например", en: "For example" };

export function heuristicQuestions(resume: string, role: string, company: string, description: string, lang: Lang = "ky"): DraftQuestion[] {
  const skills = extractSkills(`${role}\n${description}`).map((s) => s.name);
  const mk = (s: string, q: { q: L; keys: string[] }): DraftQuestion => ({ kind: "tech", topic: skillLabel(s, lang), question: q.q[lang], hint: `${KEYS_PREFIX[lang]}: ${q.keys.join(", ")}` });
  const tech: DraftQuestion[] = [];
  const used = new Set<string>();
  // first question per skill, then second ones, until we have 5
  for (let round = 0; round < 3 && tech.length < 5; round++) {
    for (const s of skills) {
      const q = TECH[s]?.[round];
      if (q && tech.length < 5) { tech.push(mk(s, q)); used.add(s); }
    }
  }
  for (const s of ["REST API", "Git", "PostgreSQL"]) {
    if (tech.length >= 3) break;
    if (!used.has(s)) tech.push(mk(s, TECH[s][0]));
  }
  const projects = projectNames(resume);
  const beh = BEHAVIORAL.slice(0, 3).map((b) => ({
    kind: "behavioral" as const,
    topic: BEH_TOPIC[lang],
    question: b.q[lang],
    hint: projects.length ? `${b.hint[lang]} ${EXAMPLE[lang]}: ${projects.slice(0, 2).join(", ")}.` : b.hint[lang],
  }));
  const comp = COMPANY(company, role).map((c) => ({ kind: "company" as const, topic: company, question: c.q[lang], hint: c.hint[lang] }));
  return [...beh.slice(0, 1), ...tech, ...beh.slice(1), ...comp];
}

export function projectNames(resume: string) {
  return resume
    .split("\n")
    .map((l) => l.trim().replace(/^[•\-*]\s*/, ""))
    .filter((l) => /\s[—–-]\s/.test(l))
    .map((l) => l.split(/\s[—–-]\s/)[0].trim())
    .filter((n) => n.length > 1 && n.length < 40 && n.split(" ").length <= 3)
    .slice(1); // first line is usually the candidate's name
}

const F = {
  ky: {
    short: "Жооп өтө кыска. Маекте 40–150 сөз (1–2 мүнөт) жакшы угулат.",
    long: "Жооп узун болуп кетти. Негизги ойду биринчи сүйлөмгө чыгар, деталдарды суроо болсо айт.",
    size: (n: number) => `Көлөмү ылайыктуу (${n} сөз).`,
    hit: (x: string) => `Негизги түшүнүктөр айтылды: ${x}.`,
    miss: (x: string) => `Булар жөнүндө да айт: ${x}.`,
    example: "Практикалык мисал бар — бул күчтүү.",
    noExample: "Өз долбооруңдан бир мисал кош: \"FlowForge'до мен муну ... үчүн колдондум\".",
    star: "STAR түзүлүшү сакталган: кырдаал → аракет → натыйжа.",
    noSituation: "Кырдаалды бир сүйлөм менен баштап бер: качан, кайсы долбоордо.",
    noAction: "\"Мен\" деп өзүңдүн конкреттүү аракетиңди айт (\"биз\" эмес).",
    noResult: "Натыйжа менен бүтүр: эмне өзгөрдү, эмнени үйрөндүң.",
    number: "Сан менен далил бар.",
    noNumber: "Бир сан кош: убакыт, тесттер, колдонуучулар, ылдамдык.",
    project: (x: string) => `Долбоорго шилтеме: ${x}.`,
  },
  ru: {
    short: "Ответ слишком короткий. На интервью хорошо звучат 40–150 слов (1–2 минуты).",
    long: "Ответ слишком длинный. Вынесите главную мысль в первое предложение, детали — по запросу.",
    size: (n: number) => `Хороший объём (${n} слов).`,
    hit: (x: string) => `Ключевые понятия названы: ${x}.`,
    miss: (x: string) => `Расскажите также про: ${x}.`,
    example: "Есть практический пример — это сильно.",
    noExample: "Добавьте пример из своего проекта: «В FlowForge я использовал это для …».",
    star: "Соблюдена структура STAR: ситуация → действия → результат.",
    noSituation: "Начните с ситуации одним предложением: когда и в каком проекте.",
    noAction: "Говорите «я» и о своих конкретных действиях (а не «мы»).",
    noResult: "Закончите результатом: что изменилось, чему научились.",
    number: "Есть подтверждение цифрой.",
    noNumber: "Добавьте цифру: время, тесты, пользователи, скорость.",
    project: (x: string) => `Ссылка на проект: ${x}.`,
  },
  en: {
    short: "The answer is too short. 40–150 words (1–2 minutes) works well in an interview.",
    long: "The answer is too long. Lead with the main point and keep details for follow-ups.",
    size: (n: number) => `Good length (${n} words).`,
    hit: (x: string) => `Key concepts covered: ${x}.`,
    miss: (x: string) => `Also mention: ${x}.`,
    example: "There is a practical example — that's strong.",
    noExample: "Add an example from your own project: \"In FlowForge I used this to …\".",
    star: "STAR structure is there: situation → action → result.",
    noSituation: "Open with the situation in one sentence: when and in which project.",
    noAction: "Say \"I\" and describe your own concrete actions (not \"we\").",
    noResult: "End with the result: what changed, what you learned.",
    number: "Backed up with a number.",
    noNumber: "Add a number: time, tests, users, speed.",
    project: (x: string) => `Project reference: ${x}.`,
  },
} satisfies Record<Lang, unknown>;

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

export function heuristicFeedback(q: { kind: QuestionKind; hint: string; question: string }, answer: string, resume: string, lang: Lang = "ky"): Feedback {
  const t = F[lang];
  const a = norm(answer);
  const words = answer.split(/\s+/).filter(Boolean).length;
  const good: string[] = [];
  const improve: string[] = [];
  let score = 0;

  if (words < 20) improve.push(t.short);
  else if (words > 260) { improve.push(t.long); score += 10; }
  else { good.push(t.size(words)); score += 20; }

  const hasNumber = /\d/.test(answer);
  const projects = projectNames(resume).filter((p) => a.includes(norm(p)));

  if (q.kind === "tech") {
    const keys = (q.hint.match(KEYS_RE)?.[1] ?? "").split(",").map((k) => norm(k.trim())).filter(Boolean);
    const hit = keys.filter((k) => a.includes(k));
    const miss = keys.filter((k) => !a.includes(k));
    score += keys.length ? Math.round((hit.length / keys.length) * 50) : 25;
    if (hit.length) good.push(t.hit(hit.join(", ")));
    if (miss.length) improve.push(t.miss(miss.join(", ")));
    if (projects.length || /мисал|example|например|долбоор|проект|project/.test(a)) { score += 20; good.push(t.example); }
    else improve.push(t.noExample);
    if (hasNumber) score += 10;
  } else {
    const star = {
      situation: /кырдаал|учурда|болгон|когда|ситуац|situation|when i|at my|при /.test(a),
      action: /мен .*(кылдым|жаздым|чечтим|колдондум|үйрөндүм|түздүм)|я (сделал|написал|решил|использовал|изучил|создал)|i (built|wrote|did|fixed|used|learned|created|decided)/.test(a),
      result: /натыйжа|жыйынтык|итог|результат|result|натыйжада|акыры|in the end|as a result/.test(a),
    };
    const parts = Object.values(star).filter(Boolean).length;
    score += parts * 13;
    if (parts === 3) good.push(t.star);
    else {
      if (!star.situation) improve.push(t.noSituation);
      if (!star.action) improve.push(t.noAction);
      if (!star.result) improve.push(t.noResult);
    }
    if (hasNumber) { score += 15; good.push(t.number); } else improve.push(t.noNumber);
    if (projects.length) { score += 7; good.push(t.project(projects.join(", "))); }
    if (q.kind === "company" && words >= 20) score += 5;
  }

  score = Math.max(5, Math.min(100, score));
  return { score, good: good.slice(0, 3), improve: improve.slice(0, 3) };
}
