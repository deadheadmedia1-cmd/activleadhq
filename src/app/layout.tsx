import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ActivLead HQ",
  description: "Local demo that shows which fictional inquiry to contact next. No messages are sent.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-palette="cobalt">
      <body>
        <a className="skip" href="#content">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
