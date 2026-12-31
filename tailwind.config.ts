import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        fb: {
          50: "#eef4ff",
          100: "#dbe7ff",
          200: "#bcd3ff",
          300: "#8eb6ff",
          400: "#5990ff",
          500: "#3366ff",
          600: "#1f4bf5",
          700: "#1837dd",
          800: "#1930b2",
          900: "#1a2e8c",
        },
        ink: {
          50: "#f7f8fa",
          100: "#eef0f4",
          200: "#dfe2e8",
          300: "#c7ccd6",
          400: "#8e96a5",
          500: "#6b7280",
          600: "#4b5563",
          700: "#374151",
          800: "#1f2937",
          900: "#111827",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,.08), 0 1px 3px rgba(16,24,40,.06)",
        pop: "0 12px 32px rgba(16,24,40,.18)",
      },
      keyframes: {
        "fade-in": { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in .18s ease-out",
        "slide-up": "slide-up .22s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
