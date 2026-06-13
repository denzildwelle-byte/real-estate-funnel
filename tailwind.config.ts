import type { Config } from "tailwindcss";

// Stage accent colors mirror the Figma concept. When the client's brand CSS
// lands (per onboarding: palette lives in the repo), map these to brand tokens.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  safelist: [
    // Stage accents are applied dynamically, so keep these classes in the build.
    "border-t-slate-700", "border-t-blue-500", "border-t-purple-500",
    "border-t-amber-400", "border-t-orange-500", "border-t-emerald-500",
    "text-slate-700", "text-blue-600", "text-purple-600",
    "text-amber-600", "text-orange-600", "text-emerald-600",
  ],
  plugins: [],
};
export default config;
