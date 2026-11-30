import type { Metadata } from "next";
import { Bebas_Neue, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

const bebasFont = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
  display: "swap",
});

const sansFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const monoFont = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Verve — Influencer Escrow & Autonomous Compliance Engine",
  description:
    "Where high-growth D2C brands & top creators lock campaigns with guaranteed escrow and automated 24/7 post compliance verification.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${bebasFont.variable} ${sansFont.variable} ${monoFont.variable} antialiased selection:bg-[#EAA023] selection:text-[#1C1715] bg-[#881A20] text-[#FAF6EE]`}
      >
        {children}
      </body>
    </html>
  );
}
