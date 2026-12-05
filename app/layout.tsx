import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "COFFEE HOUSE | Imagination and Inspiration",
  description: "Coffee House billing, orders, expenses and reports.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#1a0f0a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-roast-900 text-cream antialiased">{children}</body>
    </html>
  );
}
