import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "fishcrawl | Paste a URL. Get every screen.",
  description: "Automatically crawl any website, capture every reachable screen, and generate an interactive user flow map.",
  keywords: ["UX design", "user flow", "web crawler", "screenshot utility", "navigation map", "product design"],
  authors: [{ name: "fishcrawl" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="font-sans min-h-full flex flex-col bg-white text-primary-dark">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}


