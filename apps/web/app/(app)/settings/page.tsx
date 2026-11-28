import { Settings } from "@/components/Settings";
import { api } from "@/lib/server";
import type { Me, TgStatus } from "@/lib/types";

export const metadata = { title: "Жөндөөлөр" };

export default async function Page() {
  const [me, tg] = await Promise.all([api<Me>("/auth/me"), api<TgStatus>("/telegram")]);
  return <Settings me={me} tg={tg} />;
}
