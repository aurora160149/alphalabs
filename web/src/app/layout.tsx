import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TopNav } from "@/components/top-nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AlphaLabs — 财经与科技社区",
    template: "%s · AlphaLabs",
  },
  description: "量化投资、人工智能与全栈工程 · 社区讨论与专栏沉淀",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable}`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-dvh bg-slate-950 text-slate-100 antialiased">
        <TopNav />
        <div className="flex min-h-[calc(100dvh-57px)] flex-col">{children}</div>
      </body>
    </html>
  );
}
