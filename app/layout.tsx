import type { Metadata, Viewport } from "next";
import { ZoomLock } from "@/components/ZoomLock";
import { PwaRegister } from "@/components/Pwa";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Coffee House",
  title: "COFFEE HOUSE | Imagination and Inspiration",
  description: "Coffee House billing, orders, expenses and reports.",
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Coffee House",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#1a0f0a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-roast-900 text-cream antialiased">
        <ZoomLock />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
