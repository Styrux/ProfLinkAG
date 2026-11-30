/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'pup-maroon': '#800000',
        primary: {
          50: '#fdf2f5',
          100: '#fbe4ea',
          500: '#800000',
          600: '#690000',
          700: '#520000',
        },
      },
      boxShadow: {
        soft: '0 10px 30px rgba(17, 24, 39, 0.08)',
      },
    },
  },
  plugins: [],
}
