/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cranberry: { DEFAULT: "#b3202a", dark: "#7f141c", light: "#d94a4a" },
        holly: { DEFAULT: "#1f5134", dark: "#123724", light: "#2f7a4e" },
        pine: "#0f2e22",
        night: "#0a1712",
        cream: "#f7ebd3",
        parchment: { DEFAULT: "#efdcb3", dark: "#d9bf8a" },
        gold: { DEFAULT: "#d9a441", light: "#f2c96b", dark: "#a8761f" },
        wood: { DEFAULT: "#6b3f22", dark: "#3f2212", light: "#8f5a33" },
        ember: "#f28c28",
      },
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        festive: ['"Mountains of Christmas"', '"Fraunces"', "serif"],
        body: ['"Nunito"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        parchment: "0 10px 30px -10px rgba(40,20,5,.55), inset 0 0 40px rgba(150,100,40,.25)",
        glow: "0 0 24px rgba(242,201,107,.55)",
      },
      keyframes: {
        flicker: { "0%,100%": { opacity: "1" }, "45%": { opacity: ".82" }, "60%": { opacity: ".95" } },
        twinkle: { "0%,100%": { opacity: ".35", transform: "scale(.85)" }, "50%": { opacity: "1", transform: "scale(1.1)" } },
        sway: { "0%,100%": { transform: "rotate(-3deg)" }, "50%": { transform: "rotate(3deg)" } },
      },
      animation: {
        flicker: "flicker 2.2s ease-in-out infinite",
        twinkle: "twinkle 1.6s ease-in-out infinite",
        sway: "sway 4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
