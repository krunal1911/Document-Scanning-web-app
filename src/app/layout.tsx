import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Document Uploader — Office Web Portal",
  description: "Upload, review, approve, download bills and export monthly PDF reports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
