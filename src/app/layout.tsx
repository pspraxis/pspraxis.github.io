import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { GraphicsProvider } from "@/components/providers/GraphicsProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { VideoSky } from "@/components/gfx/VideoSky";
import { InfinityLoader } from "@/components/ui/InfinityLoader";
import { SiteHeader } from "@/components/nav/SiteHeader";
import { Footer } from "@/components/ui/Footer";
import { JarvisDock } from "@/components/jarvis/JarvisDock";

// Fonts are bundled in ./fonts (latin subsets from Fontsource, SIL OFL) so
// the site never needs to reach Google Fonts at dev or build time. When
// next/font/google could not download them, every page fell back to Arial.
// Archivo (variable weight + width) for headings and the name, Manrope for
// reading, IBM Plex Mono for the small technical labels.
const display = localFont({
  src: "./fonts/archivo-latin-wdth-normal.woff2",
  weight: "100 900",
  style: "normal",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  variable: "--font-display",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});
const body = localFont({
  src: "./fonts/manrope-latin-wght-normal.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-body",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});
const mono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
});
// Devanagari for the Hindi poems. unicode-range limits it to Devanagari code
// points, so it can sit first in a font stack and Latin still falls through
// to Manrope / Archivo (see components/poems/fonts.ts).
const devanagari = localFont({
  src: [
    { path: "./fonts/eczar-devanagari-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/eczar-devanagari-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-deva",
  display: "swap",
  fallback: [],
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF" }],
});
const editorialSerif = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-500-italic.woff2", weight: "500", style: "italic" },
    { path: "./fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-600-italic.woff2", weight: "600", style: "italic" },
  ],
  variable: "--font-serif-editorial",
  display: "swap",
  fallback: ["Georgia", "serif"],
});
const calligraphy = localFont({
  src: [
    { path: "./fonts/charm-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/charm-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-calligraphy",
  display: "swap",
  fallback: ["Georgia", "serif"],
});
const praxisCalligraphy = localFont({
  src: "./fonts/BrooklynFreeRegular-3lagX.ttf",
  weight: "400",
  style: "normal",
  variable: "--font-praxis-calligraphy",
  display: "swap",
  fallback: ["cursive"],
});

// Menu labels and "THIS IS": Cinzel, Roman inscription capitals.
const titling = localFont({
  src: "./fonts/cinzel-latin-wght-normal.woff2",
  weight: "400 900",
  style: "normal",
  variable: "--font-titling",
  display: "swap",
  fallback: ["Georgia", "serif"],
});
// "praxis" under the name on the home screen: Great Vibes, pen calligraphy.
const script = localFont({
  src: "./fonts/great-vibes-latin-400-normal.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-script",
  display: "swap",
  fallback: ["cursive"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://piyushsingh.dev";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const viewport: Viewport = {
  themeColor: "#030304",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Piyush Singh · Engineering at the edge of space and time",
    template: "%s · Piyush Singh ∞",
  },
  description:
    "Piyush Singh, dual-degree (B.Tech + M.Tech) ECE student at IIITDM Kurnool working on VLSI architecture, sub-Nyquist signal processing and FPGA accelerators. ISVLSI 2026 author.",
  keywords: [
    "Piyush Singh",
    "IIITDM Kurnool",
    "ECE",
    "VLSI",
    "Approximate Computing",
    "FPGA",
    "Sub-Nyquist",
    "ISVLSI",
    "Signal Processing",
    "Embedded Systems",
    "Portfolio",
  ],
  authors: [{ name: "Piyush Singh" }],
  icons: {
    icon: `${basePath}/icon.svg`,
    shortcut: `${basePath}/icon.svg`,
    apple: `${basePath}/icon.svg`,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Piyush Singh ∞",
    title: "Piyush Singh · Engineering at the edge of space and time",
    description:
      "VLSI architecture, sub-Nyquist signal processing and FPGA accelerators. Dual-degree ECE, IIITDM Kurnool.",
    images: [{ url: `${basePath}/video/black_hole4.jpg`, width: 1920, height: 1080, alt: "Black hole" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Piyush Singh · Engineering at the edge of space and time",
    description: "VLSI architecture · Sub-Nyquist signal processing · FPGA accelerators.",
    images: [`${basePath}/video/black_hole4.jpg`],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} ${devanagari.variable} ${editorialSerif.variable} ${calligraphy.variable} ${praxisCalligraphy.variable} ${titling.variable} ${script.variable} antialiased`}>
      <body className="relative flex min-h-screen flex-col bg-void text-bone">
        <GraphicsProvider>
          <SmoothScroll>
            <AuthProvider>
              <InfinityLoader />
              <VideoSky />
              <SiteHeader />
              <main className="relative z-10 flex-1">{children}</main>
              <Footer />
              <JarvisDock />
            </AuthProvider>
          </SmoothScroll>
        </GraphicsProvider>
      </body>
    </html>
  );
}
