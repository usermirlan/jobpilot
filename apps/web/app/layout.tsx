import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { I18nProvider } from "@/components/I18n";
import { getDict } from "@/lib/lang-server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: { default: d.meta.title, template: "%s · JobPilot" }, description: d.meta.description };
}
export const viewport: Viewport = { themeColor: "#07080c", width: "device-width", initialScale: 1 };

const themeScript = `try{var t=localStorage.getItem("jp-theme");if(!t)t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getDict();
  return (
    <html lang={lang} data-theme="dark" suppressHydrationWarning>
      <body>
        <Script id="jp-theme" strategy="beforeInteractive">{themeScript}</Script>
        <div className="backdrop" aria-hidden="true" />
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
