import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          deep: "#0B4A99",
          dark: "#07316B",
          bright: "#2185F5",
          soft: "#E7F1FD",
        },
        canvas: "#F3F6FB",
      },
    },
  },
  plugins: [],
};

export default config;
