import type { Metadata } from "next";
import { LandingPage } from "@/components/marketing/landing-page";

export const metadata: Metadata = {
  title: "ActivLead HQ — Find more leads. Follow up faster.",
  description: "Capture inquiries, prioritize your next action, and keep opportunities moving in one focused workspace.",
  alternates: { canonical: "https://activleadhq.com/" },
  openGraph: {
    title: "ActivLead HQ",
    description: "Capture inquiries, prioritize your next action, and keep opportunities moving in one focused workspace.",
    url: "https://activleadhq.com/",
    siteName: "ActivLead HQ",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "ActivLead HQ wordmark on a midnight background" }],
  },
};

export default function HomePage() {
  return <LandingPage />;
}
