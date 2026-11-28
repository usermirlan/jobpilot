"use client";
import { useEffect, useState } from "react";
import { useI18n } from "./I18n";
import { Moon, Sun } from "./icons";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { d } = useI18n();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme((document.documentElement.dataset.theme as "dark" | "light") ?? "dark"), []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("jp-theme", next); } catch {}
    setTheme(next);
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label={theme === "dark" ? d.nav.themeToLight : d.nav.themeToDark}
      className={`grid size-10 shrink-0 place-items-center rounded-xl border border-line-2 bg-panel text-ink-2 transition hover:text-ink hover:border-amber/50 ${className}`}
    >
      {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
