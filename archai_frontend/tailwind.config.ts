import type { Config } from "tailwindcss"


// Define paths where Tailwind should look for class names
const TAILWIND_CONTENT_GLOB_PATTERNS = [
  "./src/**/*.{ts,tsx}",
  "./app/**/*.{ts,tsx}",
  "./components/**/*.{ts,tsx}",
  "./pages/**/*.{ts,tsx}",
];




// Color definitions that map to CSS variables for theming
const COLOR_PALETTE_DEFINITION = {
  background: "hsl(var(--background))",
  foreground: "hsl(var(--foreground))",
  card: {
    DEFAULT: "hsl(var(--card))",
    foreground: "hsl(var(--card-foreground))",
  },
  popover: {
    DEFAULT: "hsl(var(--popover))",
    foreground: "hsl(var(--popover-foreground))",
  },
  primary: {
    DEFAULT: "hsl(var(--primary))",
    foreground: "hsl(var(--primary-foreground))",
  },
  secondary: {
    DEFAULT: "hsl(var(--secondary))",
    foreground: "hsl(var(--secondary-foreground))",
  },
  muted: {
    DEFAULT: "hsl(var(--muted))",
    foreground: "hsl(var(--muted-foreground))",
  },
  accent: {
    DEFAULT: "hsl(var(--accent))",
    foreground: "hsl(var(--accent-foreground))",
  },
  destructive: {
    DEFAULT: "hsl(var(--destructive))",
    foreground: "hsl(var(--destructive-foreground))",
  },
  border: "hsl(var(--border))",
  input: "hsl(var(--input))",
  ring: "hsl(var(--ring))",
};



//Main Tailwind configuration
const tailwindConfiguration: Config = {
  // Enable class-based dark mode
  darkMode: ["class"],
  
  // Specify content paths
  content: TAILWIND_CONTENT_GLOB_PATTERNS,
  
  // No prefix needed for class names
  prefix: "",
  
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        // Max width for optimal dashboard viewing
        "2xl": "1400px",
      },
    },
    extend: {
      colors: COLOR_PALETTE_DEFINITION,
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  
  // Additional functionality plugins
  plugins: [
    require("tailwindcss-animate"),
    require("@tailwindcss/typography"),
  ],
};

export default tailwindConfiguration;



