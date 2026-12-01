/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          800: '#0f172a',
          900: '#0b1120',
          950: '#060a12',
        },
        cyan: {
          400: '#22d3ee',
          500: '#06b6d4',
          600: '#0891b2',
        },
        transit: {
          blue: '#0284c7',
          accent: '#38bdf8',
          dark: '#030712'
        }
      }
    },
  },
  plugins: [],
}
