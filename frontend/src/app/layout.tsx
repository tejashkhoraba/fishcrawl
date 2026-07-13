import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FlowLens | Paste any URL. Get every screen.",
  description: "Automatically crawl any website, capture every reachable screen, and generate an interactive user flow map.",
  keywords: ["UX design", "user flow", "web crawler", "screenshot utility", "navigation map", "product design"],
  authors: [{ name: "FlowLens Team" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="font-sans min-h-full flex flex-col bg-white text-primary-dark">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}


