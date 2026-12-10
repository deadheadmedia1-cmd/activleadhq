import type { PaletteId } from "@/domain/types";

export type PaletteTokens = {
  id: PaletteId;
  label: string;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  text: string;
  mutedOnSurface: string;
  mutedOnCanvas: string;
  accent: string;
  accentSoft: string;
  accentForeground: string;
};

const shared = {
  canvas: "#F4F6F9",
  surface: "#FFFFFF",
  surfaceSubtle: "#F8FAFC",
  border: "#E2E8F0",
  text: "#0F172A",
  mutedOnSurface: "#64748B",
  mutedOnCanvas: "#536378",
  accentForeground: "#FFFFFF",
};

export const PALETTE_TOKENS: Record<PaletteId, PaletteTokens> = {
  cobalt: { ...shared, id: "cobalt", label: "Cobalt", accent: "#3B66F5", accentSoft: "#EFF6FF" },
  teal: { ...shared, id: "teal", label: "Teal", accent: "#0F766E", accentSoft: "#F0FDFA" },
  indigo: { ...shared, id: "indigo", label: "Indigo", accent: "#4F46E5", accentSoft: "#EEF2FF" },
  violet: {
    id: "violet",
    label: "Violet",
    canvas: "#F5F6FA",
    surface: "#FFFFFF",
    surfaceSubtle: "#F8F7FC",
    border: "#E4E3EE",
    text: "#17182E",
    mutedOnSurface: "#62657B",
    mutedOnCanvas: "#62657B",
    accent: "#6746DF",
    accentSoft: "#EEE9FF",
    accentForeground: "#FFFFFF",
  },
};

export const STATUS_COLORS = {
  successFg: "#166534",
  successBg: "#DCFCE7",
  pendingFg: "#92400E",
  pendingBg: "#FEF3C7",
  overdueFg: "#991B1B",
  overdueBg: "#FEE2E2",
  scheduledFg: "#1E293B",
  scheduledBg: "#F1F5F9",
};

function channel(hex: string, index: number): number {
  const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}
