import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bolovyapaari | Voice-first commerce",
  description: "A voice-first commerce network for India's local retailers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
