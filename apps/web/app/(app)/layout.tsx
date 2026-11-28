import { Shell } from "@/components/Shell";
import { api, API_URL } from "@/lib/server";
import type { Me } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await api<Me>("/auth/me");
  const health = await fetch(`${API_URL}/health`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ ai: "offline" }));
  return <Shell me={me} aiMode={health.ai}>{children}</Shell>;
}
