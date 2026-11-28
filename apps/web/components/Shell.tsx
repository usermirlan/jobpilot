"use client";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Me } from "@/lib/types";
import { Board, Chat, Doc, Gear, Logo, Out, Plus } from "./icons";
import { useI18n } from "./I18n";
import { LangSwitcher } from "./LangSwitcher";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", key: "board", icon: Board },
  { href: "/interview", key: "interview", short: "interviewShort", icon: Chat },
  { href: "/applications/new", key: "add", short: "addShort", icon: Plus, primary: true },
  { href: "/resume", key: "resume", short: "resumeShort", icon: Doc },
  { href: "/settings", key: "settings", icon: Gear },
] as const;

function isActive(path: string, href: string) {
  const interview = path === "/interview" || path.endsWith("/interview");
  if (href === "/interview") return interview;
  if (href === "/") return !interview && (path === "/" || (path.startsWith("/applications/") && !path.endsWith("/new")));
  return path.startsWith(href);
}

export function Shell({ me, aiMode, children }: { me: Me; aiMode: "llm" | "offline"; children: React.ReactNode }) {
  const path = usePathname();
  const { d } = useI18n();
  const label = (k: string) => (d.nav as Record<string, string>)[k];
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };
  const initial = me.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="min-h-dvh lg:pl-[248px]">
      {/* desktop sidebar */}
      <aside className="side fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col gap-6 border-r border-line px-3.5 py-5 lg:flex">
        <NextLink href="/" className="flex items-center gap-2.5 px-2 py-1 text-lg font-extrabold tracking-tight">
          <span className="grid size-[34px] place-items-center rounded-[10px] bg-gradient-to-br from-[#ffc56b] to-[#ff6b4a] text-[#0b0d12] shadow-[0_6px_20px_rgba(255,120,60,.45),inset_0_1px_0_rgba(255,255,255,.4)]">
            <Logo />
          </span>
          JobPilot
        </NextLink>
        <nav aria-label={d.nav.menu} className="flex flex-col gap-0.5 text-sm font-medium">
          {NAV.map(({ href, key, icon: Icon }) => {
            const on = isActive(path, href);
            return (
              <NextLink
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 transition ${
                  on ? "bg-gradient-to-r from-amber/20 to-amber/[.03] text-ink shadow-[inset_0_0_0_1px_rgba(255,181,71,.28)]" : "text-ink-2 hover:bg-panel hover:text-ink"
                }`}
              >
                <Icon size={17} className={on ? "text-amber" : ""} />
                {label(key)}
              </NextLink>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          <div className="glass-card flex flex-col gap-1.5 rounded-2xl p-3.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold">
              <span className={`size-2 rounded-full ${aiMode === "llm" ? "bg-mint shadow-[0_0_10px_#4ade80]" : "bg-amber"}`} />
              {aiMode === "llm" ? d.nav.aiOn : d.nav.aiOff}
            </span>
            <span className="text-xs leading-relaxed text-muted">
              {aiMode === "llm" ? d.nav.aiOnHint : d.nav.aiOffHint}
            </span>
          </div>
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="grid size-[34px] place-items-center rounded-full bg-line-2 text-sm font-bold">{initial}</span>
            <span className="flex min-w-0 flex-col text-[13px]">
              <strong className="truncate font-semibold">{me.name}</strong>
              <span className="truncate text-muted">{me.email}</span>
            </span>
          </div>
          <LangSwitcher className="mx-1" />
          <div className="flex gap-2 px-1">
            <ThemeToggle />
            <button onClick={logout} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-line-2 bg-panel text-[13px] font-semibold text-ink-2 transition hover:text-ink">
              <Out size={16} /> {d.nav.logout}
            </button>
          </div>
        </div>
      </aside>

      {/* mobile top bar */}
      <header className="side sticky top-0 z-30 flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
        <NextLink href="/" className="flex items-center gap-2 text-base font-extrabold">
          <span className="grid size-8 place-items-center rounded-[9px] bg-gradient-to-br from-[#ffc56b] to-[#ff6b4a] text-[#0b0d12]"><Logo size={16} /></span>
          JobPilot
        </NextLink>
        <div className="flex items-center gap-2">
          <LangSwitcher className="w-[118px]" />
          <ThemeToggle />
          <button onClick={logout} aria-label={d.nav.logout} className="grid size-10 place-items-center rounded-xl border border-line-2 bg-panel text-ink-2"><Out size={17} /></button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">{children}</main>

      {/* mobile tab bar */}
      <nav aria-label={d.nav.menu} className="side fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-2xl border border-line-2 px-2 py-1.5 shadow-[0_20px_50px_rgba(0,0,0,.35)] lg:hidden" style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}>
        {NAV.map((item) => {
          const { href, key, icon: Icon } = item;
          const primary = "primary" in item && item.primary;
          const short = "short" in item ? label(item.short) : label(key);
          const on = isActive(path, href);
          if (primary)
            return (
              <NextLink key={href} href={href} aria-label={label(key)} className="btn-primary -mt-6 grid size-14 place-items-center rounded-2xl">
                <Icon size={24} />
              </NextLink>
            );
          return (
            <NextLink key={href} href={href} aria-current={on ? "page" : undefined} className={`flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[11px] font-semibold ${on ? "text-amber" : "text-muted"}`}>
              <Icon size={20} />
              {short}
            </NextLink>
          );
        })}
      </nav>
    </div>
  );
}
