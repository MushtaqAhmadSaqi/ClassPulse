import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Manrope, Source_Sans_3 } from "next/font/google";
import "@/styles/globals.css";
import { ClassPulseProvider } from "@/context/ClassPulseContext";
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";
import { appearanceBootstrap } from "@/lib/pwa/appearance";

const headings = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const body = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-source-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ClassPulse · Class Deadlines Hub",
    template: "%s · ClassPulse",
  },
  description:
    "Calm, dependable academic deadline feed and opt-in reminders for university cohorts.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ClassPulse",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7FC" },
    { media: "(prefers-color-scheme: dark)", color: "#111522" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headings.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-surface-canvas text-on-surface font-sans antialiased">
        <Script id="classpulse-appearance" strategy="beforeInteractive">
          {appearanceBootstrap}
        </Script>
        <ClassPulseProvider>
          <ServiceWorkerRegistration />
          {children}
        </ClassPulseProvider>
      </body>
    </html>
  );
}
