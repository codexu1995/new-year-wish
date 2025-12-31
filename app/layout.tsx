import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "2025 新年愿望成真",
  description: "输入你的愿望，生成专属新年视频",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-red-950 text-white font-sans">
        {children}
      </body>
    </html>
  );
}
