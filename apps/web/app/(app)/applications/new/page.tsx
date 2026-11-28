import { NewApplication } from "@/components/NewApplication";
import { getDict } from "@/lib/lang-server";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.add };
}

export default function Page() {
  return <NewApplication />;
}
