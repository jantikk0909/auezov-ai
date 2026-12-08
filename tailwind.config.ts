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
        obsidian: {
          DEFAULT: "#141510",
          light: "#1D1F18",
          card: "#1A1C15",
          elevated: "#23261D",
        },
        brass: {
          DEFAULT: "#D1B078",
          light: "#E4C998",
          dark: "#A68650",
          muted: "rgba(209, 176, 120, 0.18)",
        },
        parchment: {
          DEFAULT: "#F5EFE3",
          muted: "#C8C0B0",
          dim: "#8F8879",
        },
        emerald: {
          steppe: "#35483C",
          light: "#4B6856",
        },
        terracotta: {
          DEFAULT: "#78543B",
          light: "#966B4D",
        },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "Times New Roman", "serif"],
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        museum: "0 20px 50px -15px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(209, 176, 120, 0.16)",
        brassGlow: "0 0 28px rgba(209, 176, 120, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
