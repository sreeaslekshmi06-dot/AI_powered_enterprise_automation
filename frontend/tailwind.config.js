/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          850: '#131e35',
          875: '#0f172a',
          950: '#070a13',
        },
        indigo: {
          650: '#4f46e5',
        }
      }
    },
  },
  plugins: [],
}
