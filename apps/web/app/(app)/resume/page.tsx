import { ResumeEditor } from "@/components/ResumeEditor";
import { getDict } from "@/lib/lang-server";
import { api } from "@/lib/server";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.resume };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [{ content, updatedAt }, sp] = await Promise.all([api<{ content: string; updatedAt: string | null }>("/resume"), searchParams]);
  return <ResumeEditor initial={content} updatedAt={updatedAt} welcome={!!sp.welcome} />;
}
