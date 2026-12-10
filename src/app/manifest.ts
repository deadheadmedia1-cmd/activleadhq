import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ActivLead HQ",
    short_name: "ActivLead",
    description: "Capture inquiries, prioritize the next follow-up, and record what happened.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#F5F6FA",
    theme_color: "#090B21",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
