import { PlaneLoader } from "@/components/AiLoaders";
import { getDict } from "@/lib/lang-server";

export default async function Loading() {
  const { d } = await getDict();
  return <PlaneLoader labels={d.loader.page} slowHint={d.loader.wake} />;
}
