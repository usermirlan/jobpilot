import "server-only";
import { cookies, headers } from "next/headers";
import { dictFor, fromAcceptLanguage, isLang, LANG_COOKIE, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  return fromAcceptLanguage((await headers()).get("accept-language"));
}

export async function getDict() {
  const lang = await getLang();
  return { lang, d: dictFor(lang) };
}
