"use client";
import { createContext, useContext } from "react";
import { dictFor, type Dict, type Lang } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; d: Dict }>({ lang: "ky", d: dictFor("ky") });

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={{ lang, d: dictFor(lang) }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
