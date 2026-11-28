"use client";
import { useI18n } from "@/components/I18n";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const { d } = useI18n();
  return (
    <div className="glass mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-3xl p-10 text-center">
      <p className="text-lg font-bold">{d.misc.errTitle}</p>
      <p className="text-sm text-muted">{d.misc.errText}</p>
      <button onClick={reset} className="btn-primary mt-2 rounded-xl px-5 py-2.5 text-sm">{d.misc.retry}</button>
    </div>
  );
}
