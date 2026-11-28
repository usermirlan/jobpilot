import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "JobPilot — жумуш издөө жардамчысы", template: "%s · JobPilot" },
  description: "Арыздарды башкаруу, AI менен вакансия талдоо жана cover letter.",
};
export const viewport: Viewport = { themeColor: "#07080c", width: "device-width", initialScale: 1 };

const themeScript = `try{var t=localStorage.getItem("jp-theme");if(!t)t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ky" data-theme="dark" suppressHydrationWarning>
      <body>
        <Script id="jp-theme" strategy="beforeInteractive">{themeScript}</Script>
        <div className="backdrop" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
