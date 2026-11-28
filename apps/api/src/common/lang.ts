import { createParamDecorator, ExecutionContext } from "@nestjs/common";

export const LANGS = ["ky", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

/** UI language of the request (x-lang header set by the web proxy), Kyrgyz by default. */
export const ReqLang = createParamDecorator((_: unknown, ctx: ExecutionContext): Lang => {
  const h = ctx.switchToHttp().getRequest().headers["x-lang"];
  return isLang(h) ? h : "ky";
});
