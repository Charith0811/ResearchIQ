import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ResearchProvider } from "@/context/research-context";

export const metadata: Metadata = {
  title: "ResearchIQ — AI-Powered Research Intelligence Platform",
  description:
    "Investigate complex questions with live web intelligence, multi-source synthesis, conflicting evidence detection, and clickable citations.",
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#07070b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#07070b] text-zinc-100 antialiased selection:bg-purple-500/30 selection:text-purple-100">
        <ResearchProvider>{children}</ResearchProvider>
      </body>
    </html>
  );
}
