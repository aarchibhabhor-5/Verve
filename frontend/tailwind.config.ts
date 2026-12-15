import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        verve: {
          burgundy: {
            DEFAULT: "#881A20",
            hover: "#6E1318",
            dark: "#540C10",
            light: "#A4222A",
            subtle: "#F9ECEC",
          },
          mustard: {
            DEFAULT: "#EAA023",
            hover: "#D48F19",
            dark: "#B8780E",
            light: "#F7BE54",
            tint: "#FFF4DD",
          },
          forest: {
            DEFAULT: "#173020",
            dark: "#0F2015",
            card: "#1E3B27",
            light: "#285135",
          },
          cream: {
            DEFAULT: "#FAF6EE",
            card: "#FFFDF9",
            dark: "#EFE8DA",
            border: "#E2D8C7",
          },
          ink: {
            DEFAULT: "#1C1715",
            soft: "#453E3B",
            muted: "#766E6A",
          },
        },
        brand: {
          wine: {
            DEFAULT: "#5E1015",
            hover: "#490C10",
            dark: "#3B080C",
            subtle: "#F8ECEE",
          },
          forest: {
            DEFAULT: "#142B1D",
            hover: "#0F2217",
            dark: "#0B1A11",
          },
          pine: {
            DEFAULT: "#1C3826",
            hover: "#244731",
          },
          brass: {
            DEFAULT: "#D98E16",
            hover: "#BF7B0F",
            light: "#F0A732",
          },
          cream: {
            DEFAULT: "#FAF6EE",
            card: "#FFFDF9",
            pure: "#FFFFFF",
          },
          ink: "#1C1715",
        },
      },
      fontFamily: {
        bebas: ["var(--font-bebas)", "Impact", "sans-serif"],
        dm: ["var(--font-dm-sans)", "sans-serif"],
        sans: ["var(--font-jakarta)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-space-mono)", "ui-monospace", "monospace"],
        instrument: ["var(--font-instrument)", "Georgia", "serif"],
        newsreader: ["var(--font-newsreader)", "Georgia", "serif"],
        syne: ["var(--font-syne)", "sans-serif"],
        spaceGrotesk: ["var(--font-space-grotesk)", "sans-serif"],
        jetbrains: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
        bricolage: ["var(--font-bricolage)", "sans-serif"],
      },
      boxShadow: {
        "retro-sm": "2px 2px 0px #1C1715",
        "retro": "4px 4px 0px #1C1715",
        "retro-lg": "6px 6px 0px #1C1715",
        "retro-xl": "8px 8px 0px #1C1715",
        "retro-mustard": "4px 4px 0px #EAA023",
        "retro-white": "4px 4px 0px #FAF6EE",
      },
      borderRadius: {
        "retro": "12px",
        "retro-lg": "16px",
        "retro-xl": "24px",
      },
    },
  },
  plugins: [],
};
export default config;
