import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        roast: {
          950: "#0c0705",
          900: "#1a0f0a",
          850: "#24150e",
          800: "#2d1c13",
          700: "#43291b",
          600: "#5c3a26",
          500: "#7a5136",
        },
        cream: "#f5ead7",
        gold: "#d9a441",
        ember: "#b83a2b",
        matcha: "#4f9d69",
      },
      fontFamily: {
        sans: ["var(--font-ui)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      boxShadow: {
        panel: "0 16px 40px rgba(0,0,0,.32)",
      },
    },
  },
  plugins: [],
};

export default config;
