"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANG_COOKIE, LANG_LABEL, LANG_NAME, LANGS, type Lang } from "@/lib/i18n";
import { useI18n } from "./I18n";

/** KY / RU / EN segmented control. Saves a cookie (and the user's profile language when logged in). */
export function LangSwitcher({ className = "", syncProfile = true }: { className?: string; syncProfile?: boolean }) {
  const { lang, d } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();

  async function pick(l: Lang) {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    if (syncProfile) await fetch("/api/p/auth/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang: l }) }).catch(() => null);
    start(() => router.refresh());
  }

  return (
    <div role="radiogroup" aria-label={d.nav.language} className={`flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-line-2 bg-panel p-1 ${pending ? "opacity-70" : ""} ${className}`}>
      {LANGS.map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={lang === l}
          title={LANG_NAME[l]}
          onClick={() => pick(l)}
          className={`h-full flex-1 rounded-lg px-2 font-mono text-[11px] font-bold transition ${lang === l ? "bg-solid text-ink shadow-[0_2px_8px_rgba(0,0,0,.15)]" : "text-muted hover:text-ink"}`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}
