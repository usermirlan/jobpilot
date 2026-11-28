"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="glass mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-3xl p-10 text-center">
      <p className="text-lg font-bold">Бир нерсе туура эмес кетти</p>
      <p className="text-sm text-muted">API иштеп жатканын текшериңиз (порт 4000).</p>
      <button onClick={reset} className="btn-primary mt-2 rounded-xl px-5 py-2.5 text-sm">Кайра аракет</button>
    </div>
  );
}
