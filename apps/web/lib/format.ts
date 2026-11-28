const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const MONTHS_SHORT = ["ЯНВ", "ФЕВ", "МАР", "АПР", "МАЙ", "ИЮН", "ИЮЛ", "АВГ", "СЕН", "ОКТ", "НОЯ", "ДЕК"];
export const WEEKDAYS = ["Жекшемби", "Дүйшөмбү", "Шейшемби", "Шаршемби", "Бейшемби", "Жума", "Ишемби"];

export function longDate(d = new Date()) {
  return `${WEEKDAYS[d.getDay()]} · ${d.getDate()} ${MONTHS[d.getMonth()]}`.toUpperCase();
}

function dayDiff(d: Date, now = new Date()) {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / 86_400_000);
}

export function whenLabel(iso: string) {
  const d = new Date(iso);
  const diff = dayDiff(d);
  const time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  if (diff === 0) return `БҮГҮН · ${time}`;
  if (diff === 1) return `ЭРТЕҢ · ${time}`;
  if (diff === -1) return "КЕЧЭЭ";
  return `${d.getDate()}-${MONTHS_SHORT[d.getMonth()]}`;
}

export function ago(iso: string | null) {
  if (!iso) return "";
  const diff = -dayDiff(new Date(iso));
  if (diff <= 0) return "бүгүн";
  if (diff === 1) return "кечээ";
  if (diff < 7) return `${diff} күн мурун`;
  if (diff < 30) return `${Math.floor(diff / 7)} апта мурун`;
  return `${Math.floor(diff / 30)} ай мурун`;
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
