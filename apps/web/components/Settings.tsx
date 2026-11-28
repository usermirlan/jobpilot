"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import type { Me, TgStatus } from "@/lib/types";
import { Check, Send } from "./icons";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full border transition ${on ? "border-amber/60 bg-gradient-to-r from-[#ffc56b] to-coral" : "border-line-2 bg-panel"}`}>
      <span className={`absolute top-0.5 size-[22px] rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export function Settings({ me: initialMe, tg: initialTg }: { me: Me; tg: TgStatus }) {
  const router = useRouter();
  const [me, setMe] = useState(initialMe);
  const [tg, setTg] = useState(initialTg);
  const [name, setName] = useState(initialMe.name);
  const [goal, setGoal] = useState(initialMe.weeklyGoal);
  const [saved, setSaved] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);

  const flash = (k: string) => { setSaved(k); setTimeout(() => setSaved((s) => (s === k ? null : s)), 1800); };
  async function patch(body: Partial<Me>, key: string) {
    setErr(null);
    try { setMe(await call<Me>("/auth/me", "PATCH", body)); flash(key); router.refresh(); }
    catch (e) { setErr((e as Error).message); }
  }

  // after opening the bot, poll until the chat is linked
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(async () => {
      const s = await call<TgStatus>("/telegram").catch(() => null);
      if (s?.linked) { setTg(s); setWaiting(false); setLink(null); router.refresh(); }
    }, 2500);
    const stop = setTimeout(() => setWaiting(false), 5 * 60_000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [waiting, router]);

  async function connect() {
    setErr(null);
    try {
      const r = await call<{ url: string | null }>("/telegram/link", "POST");
      if (!r.url) return setErr("Боттун аты аныкталган жок. TELEGRAM_BOT_TOKEN туура экенин текшериңиз.");
      setLink(r.url);
      setWaiting(true);
      window.open(r.url, "_blank", "noopener");
    } catch (e) { setErr((e as Error).message); }
  }
  async function unlink() { await call("/telegram/link", "DELETE"); setTg({ ...tg, linked: false }); router.refresh(); }
  async function test() { const r = await call<{ ok: boolean }>("/telegram/test", "POST"); if (r.ok) flash("test"); }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="rise text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl"><span className="grad-text">Жөндөөлөр</span></h1>
        <p className="text-sm text-muted">{me.email}</p>
      </header>
      {err && <p role="alert" className="rounded-xl border border-rose/30 bg-rose/10 px-3 py-2.5 text-[13px] text-rose">{err}</p>}

      <section className="glass rise flex flex-col gap-4 rounded-[22px] p-5 sm:p-6" style={{ animationDelay: "60ms" }}>
        <h2 className="text-[15px] font-semibold">Профиль</h2>
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); patch({ name }, "name"); }}>
          <label className="flex flex-1 flex-col gap-1.5 text-[13px] font-semibold text-ink-2">Атыңыз<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required className="field" /></label>
          <button disabled={name.trim() === me.name} className="h-[46px] rounded-xl border border-line-2 px-5 text-[13px] font-semibold hover:border-amber/50 disabled:opacity-50">{saved === "name" ? "✓ Сакталды" : "Сактоо"}</button>
        </form>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-ink-2">Апталык максат</span>
            <span className="font-mono text-sm font-bold">{goal} арыз {saved === "goal" && <span className="text-mint">✓</span>}</span>
          </div>
          <input type="range" min={1} max={40} value={goal} onChange={(e) => setGoal(Number(e.target.value))} onPointerUp={() => goal !== me.weeklyGoal && patch({ weeklyGoal: goal }, "goal")} onKeyUp={() => goal !== me.weeklyGoal && patch({ weeklyGoal: goal }, "goal")} className="w-full accent-[#ff7a4d]" aria-label="Апталык максат" />
          <span className="text-xs text-muted">Junior үчүн аптасына 10–15 сапаттуу арыз жакшы темп.</span>
        </div>
      </section>

      <section className="spin-border rise rounded-[22px] p-[1.5px]" style={{ animationDelay: "120ms" }}>
        <div className="ai-panel flex flex-col gap-4 rounded-[21px] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#229ED9] text-white shadow-[0_8px_24px_rgba(34,158,217,.4)]"><Send size={20} /></span>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-semibold">Telegram эскертүүлөрү</h2>
              <span className="text-[13px] text-muted">{tg.linked ? <span className="text-mint">● Туташкан{tg.botUsername ? ` · @${tg.botUsername}` : ""}</span> : tg.enabled ? "Туташа элек" : "Серверде бот жөндөлгөн эмес"}</span>
            </div>
          </div>
          <ul className="flex flex-col gap-1.5 text-[13px] text-ink-2">
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-mint" /> Маек, тест жана башка кадамдардан 2 саат мурун эскертүү</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-mint" /> Ар күнү саат 9:00до кыскача план жана жооп күткөн компаниялар</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-mint" /> Ботто /today буйругу менен бүгүнкү план</li>
          </ul>
          {!tg.enabled ? (
            <p className="rounded-xl border border-line-2 bg-panel px-3.5 py-3 text-[13px] leading-relaxed text-muted">
              Иштетүү үчүн @BotFather'дан бот түзүп, анын токенин серверге <code className="font-mono text-ink-2">TELEGRAM_BOT_TOKEN</code> катары кошуңуз, анан API'ни кайра иштетиңиз.
            </p>
          ) : tg.linked ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel px-3.5 py-3">
                <span className="text-[13px] font-semibold">Эртең мененки план (9:00)</span>
                <Toggle on={me.remindDaily} onChange={(v) => patch({ remindDaily: v }, "daily")} label="Эртең мененки план" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={test} className="btn-primary flex h-10 items-center gap-2 rounded-xl px-4 text-[13px]"><Send size={15} /> {saved === "test" ? "Жөнөтүлдү ✓" : "Сыноо билдирүүсү"}</button>
                <button onClick={unlink} className="h-10 rounded-xl border border-line-2 px-4 text-[13px] font-semibold text-muted hover:border-rose/50 hover:text-rose">Ажыратуу</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button onClick={connect} className="btn-primary flex h-11 items-center justify-center gap-2 rounded-xl text-sm"><Send size={16} /> Telegram'ды туташтыруу</button>
              {waiting && (
                <p className="text-center text-[13px] text-muted">
                  Ботто <b>Start</b> баскычын басыңыз… <span className="pulse inline-block size-2 rounded-full bg-amber align-middle" />
                  {link && <> Ачылбай калса: <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-amber hover:underline">шилтеме</a></>}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
