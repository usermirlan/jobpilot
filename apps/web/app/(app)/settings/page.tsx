import { Settings } from "@/components/Settings";
import { getDict } from "@/lib/lang-server";
import { api } from "@/lib/server";
import type { Me, TgStatus } from "@/lib/types";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.settings };
}

export default async function Page() {
  const [me, tg] = await Promise.all([api<Me>("/auth/me"), api<TgStatus>("/telegram")]);
  return <Settings me={me} tg={tg} />;
}
