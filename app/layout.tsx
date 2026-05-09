import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "CPI Trace",
  description: "A visual CPI debugger for Solana transactions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
