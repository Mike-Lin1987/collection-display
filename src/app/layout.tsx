import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "我的收藏博物館",
  description: "個人收藏品展示與管理網站",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
