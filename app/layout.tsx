import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { QuickLookupLauncher } from "@/components/features/reference/QuickLookupLauncher";
import { AmbientBackground } from "@/components/layout/AmbientBackground";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { OfflinePwaManager } from "@/components/pwa/OfflinePwaManager";
import { WinterAtmosphere } from "@/components/ui/WinterAtmosphere";
import { WordInspectorProvider } from "@/components/word-inspector/GlobalWordInspector";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
  style: ["normal", "italic"],
});

const fraunces = Fraunces({
  variable: "--font-brand-serif",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Parla — Nauči talijanski",
    template: "%s · Parla",
  },
  description:
    "Pričaj talijanski od prvog dana. Interaktivni tečaj talijanskog jezika za govornike hrvatskog (CEFR A1–C1) uz priče, pametno ponavljanje i vježbe.",
  applicationName: "Parla",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Parla",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FDF8EE" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("color-scheme");var m=document.querySelector('meta[name="color-scheme"]');if(m){m.content=s==="light"||s==="dark"?s:"light dark";}var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="hr"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${inter.variable} ${newsreader.variable} ${fraunces.variable} antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-dvh overflow-x-clip bg-transparent text-foreground selection:bg-poster-ochre-tint selection:text-foreground">
        <SettingsProvider>
          <WordInspectorProvider>
            <AmbientBackground />
            <WinterAtmosphere />
            {children}
            <QuickLookupLauncher />
            <OfflinePwaManager />
          </WordInspectorProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
