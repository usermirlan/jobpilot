import { ResumeEditor } from "@/components/ResumeEditor";
import { api } from "@/lib/server";

export const metadata = { title: "Менин резюмем" };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [{ content, updatedAt }, sp] = await Promise.all([api<{ content: string; updatedAt: string | null }>("/resume"), searchParams]);
  return <ResumeEditor initial={content} updatedAt={updatedAt} welcome={!!sp.welcome} />;
}
