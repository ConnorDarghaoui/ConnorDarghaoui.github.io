/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './_includes/**/*.html',
    './_layouts/**/*.html',
    './_projects/**/*.md',
    './about/**/*.html',
    './es/**/*.html',
    './process/**/*.html',
    './index.html',
    './404.html'
  ],
  theme: {
    extend: {
      colors: {
        blue: {
          600: "#5f5e5e"
        },
        "surface-bright": "#f9f9f9",
        "on-primary": "#faf7f6",
        "inverse-on-surface": "#9c9d9d",
        "surface-container-low": "#f2f4f4",
        "on-secondary-container": "#2d3435",
        "inverse-surface": "#0c0f0f",
        "on-tertiary-fixed-variant": "#376430",
        "primary": "#5f5e5e",
        "error-container": "#fe8983",
        "surface-container-high": "#e4e9ea",
        "surface-dim": "#d4dbdd",
        "secondary": "#5f5e5e",
        "on-secondary-fixed": "#403f3f",
        "surface-tint": "#5f5e5e",
        "secondary-container": "#e5e2e1",
        "tertiary-container": "#b9eeab",
        "tertiary": "#3c6a35",
        "primary-fixed-dim": "#d7d4d3",
        "on-tertiary-container": "#2d5a27",
        "secondary-dim": "#535252",
        "primary-dim": "#535252",
        "tertiary-fixed-dim": "#abdf9e",
        "on-error-container": "#752121",
        "on-error": "#fff7f6",
        "on-tertiary": "#ebffe0",
        "surface-variant": "#dde4e5",
        "on-surface-variant": "#5a6061",
        "on-secondary-fixed-variant": "#5c5b5b",
        "on-background": "#2d3435",
        "error-dim": "#4e0309",
        "on-primary-fixed": "#403f3f",
        "tertiary-dim": "#305d2a",
        "surface": "#f9f9f9",
        "on-surface": "#2d3435",
        "on-tertiary-fixed": "#1a4716",
        "error": "#9f403d",
        "secondary-fixed-dim": "#d7d4d3",
        "surface-container-highest": "#dde4e5",
        "on-primary-container": "#525151",
        "outline-variant": "#adb3b4",
        "on-secondary": "#faf7f6",
        "secondary-fixed": "#e5e2e1",
        "on-primary-fixed-variant": "#5c5b5b",
        "tertiary-fixed": "#b9eeab",
        "background": "#f9f9f9",
        "inverse-primary": "#ffffff",
        "surface-container-lowest": "#ffffff",
        "outline": "#757c7d",
        "primary-fixed": "#e5e2e1",
        "surface-container": "#ebeeef",
        "primary-container": "#e5e2e1"
      },
      fontFamily: {
        "headline": ["Inter", "sans-serif"],
        "body": ["Inter", "sans-serif"],
        "label": ["Inter", "sans-serif"]
      },
      borderRadius: {
        "DEFAULT": "0.5rem",
        "lg": "0.75rem",
        "xl": "1rem",
        "full": "9999px"
      },
      ringColor: {
        DEFAULT: "rgba(95, 94, 94, 0.35)"
      }
    }
  },
  plugins: [
    require('@tailwindcss/forms')({
      strategy: 'class'
    }),
    require('@tailwindcss/container-queries')
  ]
}
