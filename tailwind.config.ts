import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        lunar: {
          950: "#07070B",
          900: "#0B0B12",
          800: "#111119",
          700: "#191925",
          600: "#26263A",
          silver: "#C9CDD9",
          mist: "#8B8FA3"
        },
        nova: {
          DEFAULT: "#7C5CFF",
          soft: "#A594FF",
          dim: "#4B3B99"
        },
        gilt: "#D4AF37"
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"]
      },
      boxShadow: {
        glow: "0 0 40px -10px rgba(124, 92, 255, 0.45)"
      },
      backgroundImage: {
        "lunar-radial": "radial-gradient(ellipse at top, rgba(124,92,255,0.15), transparent 60%)"
      }
    }
  },
  plugins: []
};

export default config;
