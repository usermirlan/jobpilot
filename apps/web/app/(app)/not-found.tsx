import NextLink from "next/link";
export default function NotFound() {
  return (
    <div className="glass mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-3xl p-10 text-center">
      <span className="grad-text text-6xl font-extrabold">404</span>
      <p className="text-muted">Мындай барак же арыз табылган жок.</p>
      <NextLink href="/" className="btn-primary mt-2 rounded-xl px-5 py-2.5 text-sm">Тактага кайтуу</NextLink>
    </div>
  );
}
