import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "成都地区InSAR监测",
  description: "基于 MapLibre GL JS、Turf.js 空间索引和 ECharts 的点面重分类与时间序列曲线联动分析系统",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
