import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { getDict } from "@/lib/lang-server";

export async function generateMetadata() {
  const { d } = await getDict();
  return { title: d.meta.login };
}

export default function Page() {
  return <Suspense><AuthForm mode="login" /></Suspense>;
}
