import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLang, LANG_COOKIE } from "./i18n";

export const API_URL = process.env.API_URL ?? "http://localhost:4000/api";
export const TOKEN_COOKIE = "jp_token";

/** Server-side fetch to the Nest API with the user's token. Redirects to /login on 401. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const jar = await cookies();
  const token = jar.get(TOKEN_COOKIE)?.value;
  const lang = jar.get(LANG_COOKIE)?.value;
  if (!token) redirect("/login");
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...(isLang(lang) ? { "x-lang": lang } : {}), ...(init.headers ?? {}) },
  });
  if (res.status === 401) redirect("/login?expired=1");
  if (!res.ok) throw new Error(`API ${res.status} ${path}`);
  return res.json() as Promise<T>;
}
