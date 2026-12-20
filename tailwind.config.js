/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#05060f', 900: '#0a0c1a', 800: '#11142a', 700: '#1b1f3b', 600: '#2a2f55' },
        brand: { 400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed' },
        sky2: { 400: '#60a5fa', 500: '#3b82f6' },
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
