import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simulation AI Cost Explorer",
  description:
    "Demo of client-level AI cost attribution using Vercel AI Gateway Custom Reporting.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
