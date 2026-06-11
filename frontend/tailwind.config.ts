import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18202b",
        panel: "#f6f8fb",
        line: "#d9e2ec",
        accent: "#0f766e",
        warn: "#d97706",
        danger: "#dc2626",
      },
      boxShadow: {
        soft: "0 8px 24px rgba(24, 32, 43, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;

