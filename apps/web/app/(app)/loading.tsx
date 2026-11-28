export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Жүктөлүүдө">
      <span className="skeleton h-10 w-2/3 rounded-xl" />
      <div className="grid gap-3.5 md:grid-cols-3">{[0, 1, 2].map((i) => <span key={i} className="skeleton h-56 rounded-[22px]" />)}</div>
      <span className="skeleton h-72 rounded-[22px]" />
    </div>
  );
}
