import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import { LanguageOnboarding } from "@/components/features/onboarding/LanguageOnboarding";
import { QuickLookupModal } from "@/components/features/reference/QuickLookupModal";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { WinterAtmosphere } from "@/components/ui/WinterAtmosphere";
import "./globals.css";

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

export const metadata: Metadata = {
  title: {
    default: "Italiano Studio — CEFR A1–B2",
    template: "%s · Italiano Studio",
  },
  description:
    "Editorial Italian study PWA (CEFR A1–B2) with graded reading, FSRS spaced repetition, and Gemini structured coaching.",
  applicationName: "Italiano Studio",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Italiano",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-192.svg", type: "image/svg+xml" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF9F6" },
    { media: "(prefers-color-scheme: dark)", color: "#121211" },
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
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${newsreader.variable} antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-dvh overflow-x-clip bg-background text-foreground selection:bg-accent selection:text-accent-foreground">
        <SettingsProvider>
          <WinterAtmosphere />
          {children}
          <Suspense fallback={null}>
            <LanguageOnboarding />
          </Suspense>
          <QuickLookupModal />
        </SettingsProvider>
      </body>
    </html>
  );
}
