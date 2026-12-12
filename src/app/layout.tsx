import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import { PwaClient } from "@/components/pwa/pwa-client";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://activleadhq.com"),
  title: "ActivLead HQ",
  description: "Capture inquiries, prioritize the next follow-up, and record what happened. Messages are not sent for you.",
  applicationName: "ActivLead HQ",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-palette="violet" suppressHydrationWarning>
      <body className={inter.className}>
        <Script id="palette-boot" strategy="beforeInteractive">
          {`try{var raw=localStorage.getItem("activlead-hq-phase-a-v1");var saved=raw?JSON.parse(raw):null;if(saved&&["cobalt","teal","indigo","violet"].indexOf(saved.palette)>=0&&location.pathname.indexOf("/demo")===0)document.documentElement.dataset.palette=saved.palette;}catch(e){}`}
        </Script>
        <PwaClient />
        <a className="skip" href="#content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
