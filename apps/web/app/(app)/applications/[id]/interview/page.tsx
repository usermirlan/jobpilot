import { notFound } from "next/navigation";
import { InterviewPrep } from "@/components/InterviewPrep";
import { getDict } from "@/lib/lang-server";
import { api, API_URL } from "@/lib/server";
import type { AppFull, Question } from "@/lib/types";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.interview };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [app, qs, health] = await Promise.all([
    api<AppFull>(`/applications/${id}`).catch(() => null),
    api<Question[]>(`/applications/${id}/questions`).catch(() => []),
    fetch(`${API_URL}/health`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ ai: "offline" })),
  ]);
  if (!app) notFound();
  return <InterviewPrep app={app} initial={qs} aiMode={health.ai} />;
}
