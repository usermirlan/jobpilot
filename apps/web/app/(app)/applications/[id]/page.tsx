import { notFound } from "next/navigation";
import { AppDetail } from "@/components/AppDetail";
import { api } from "@/lib/server";
import type { AppFull } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await api<AppFull>(`/applications/${id}`).catch(() => null);
  return { title: a ? `${a.company} — ${a.role}` : "Арыз" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const app = await api<AppFull>(`/applications/${id}`).catch(() => null);
  if (!app) notFound();
  return <AppDetail initial={app} />;
}
