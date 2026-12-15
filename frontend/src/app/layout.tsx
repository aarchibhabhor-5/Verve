import type { Metadata } from "next";
import {
  Bebas_Neue,
  Plus_Jakarta_Sans,
  Space_Mono,
  DM_Sans,
  Instrument_Serif,
  Newsreader,
  Syne,
  Space_Grotesk,
  JetBrains_Mono,
  Bricolage_Grotesque,
} from "next/font/google";
import "./globals.css";

const bebasFont = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
  display: "swap",
});

const dmSansFont = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const spaceMonoFont = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-space-mono",
  display: "swap",
});

const instrumentSerifFont = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const newsreaderFont = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const jakartaFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const syneFont = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
});

const spaceGroteskFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMonoFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const bricolageFont = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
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
        className={`${bebasFont.variable} ${dmSansFont.variable} ${spaceMonoFont.variable} ${instrumentSerifFont.variable} ${newsreaderFont.variable} ${jakartaFont.variable} ${syneFont.variable} ${spaceGroteskFont.variable} ${jetbrainsMonoFont.variable} ${bricolageFont.variable} antialiased selection:bg-[#EAA023] selection:text-[#1C1715] bg-[#881A20] text-[#FAF6EE]`}
      >
        {children}
      </body>
    </html>
  );
}
