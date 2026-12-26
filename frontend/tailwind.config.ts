import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18211f",
        moss: "#245e4b",
        cream: "#f7f6f1",
        line: "#e5e7e1",
      },
      boxShadow: { card: "0 10px 35px rgba(24,33,31,.06)" },
    },
  },
  plugins: [],
};

export default config;
