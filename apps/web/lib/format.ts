import { dictFor, type Lang } from "./i18n";

/** Dates are always shown in the app's time zone, also when rendered on a UTC server (Vercel). */
export const TZ = process.env.NEXT_PUBLIC_TZ ?? "Asia/Bishkek";
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function zoned(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  const y = Number(p.year), m = Number(p.month), day = Number(p.day);
  return { y, m, day, time: `${p.hour}:${p.minute}`, dayNum: Date.UTC(y, m - 1, day) / 86_400_000, weekday: new Date(Date.UTC(y, m - 1, day)).getUTCDay() };
}

export function weekdayName(dateKey: string, lang: Lang) {
  return dictFor(lang).date.weekdays[new Date(dateKey + "T12:00:00Z").getUTCDay()];
}

export function longDate(lang: Lang, d = new Date()) {
  const z = zoned(d);
  const t = dictFor(lang).date;
  return (lang === "en" ? `${t.weekdays[z.weekday]} · ${t.months[z.m - 1]} ${z.day}` : `${t.weekdays[z.weekday]} · ${z.day} ${t.months[z.m - 1]}`).toUpperCase();
}

function dayDiff(d: Date, now = new Date()) {
  return zoned(d).dayNum - zoned(now).dayNum;
}

export function whenLabel(iso: string, lang: Lang) {
  const t = dictFor(lang).date;
  const d = new Date(iso);
  const diff = dayDiff(d);
  const z = zoned(d);
  if (diff === 0) return `${t.today} · ${z.time}`;
  if (diff === 1) return `${t.tomorrow} · ${z.time}`;
  if (diff === -1) return t.yesterday;
  return lang === "en" ? `${t.monthsShort[z.m - 1]} ${z.day}` : `${z.day}-${t.monthsShort[z.m - 1]}`;
}

export function ago(iso: string | null, lang: Lang) {
  if (!iso) return "";
  const t = dictFor(lang).date;
  const diff = -dayDiff(new Date(iso));
  if (diff <= 0) return t.agoToday;
  if (diff === 1) return t.agoYesterday;
  if (diff < 7) return t.agoDays(diff);
  if (diff < 30) return t.agoWeeks(Math.floor(diff / 7));
  return t.agoMonths(Math.floor(diff / 30));
}

export function initials(name: string) {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase();
}

const LOGO_GRADS = [
  "linear-gradient(135deg,#ffd28a,#ff7a4d)", "linear-gradient(135deg,#c4b5fd,#7c5cff)", "linear-gradient(135deg,#86efac,#22c55e)",
  "linear-gradient(135deg,#7dd3fc,#3b82f6)", "linear-gradient(135deg,#f9a8d4,#e879f9)", "linear-gradient(135deg,#fde68a,#f59e0b)",
  "linear-gradient(135deg,#a5f3fc,#06b6d4)",
];
export function logoBg(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return LOGO_GRADS[h % LOGO_GRADS.length];
}

export function matchTone(m: number | null) {
  if (m == null) return { color: "var(--muted)", bg: "var(--panel)" };
  if (m >= 75) return { color: "#4ade80", bg: "rgba(74,222,128,.12)" };
  if (m >= 50) return { color: "#ffb547", bg: "rgba(255,181,71,.12)" };
  return { color: "#f87171", bg: "rgba(248,113,113,.12)" };
}
