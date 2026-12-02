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
        panel:
          '0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 24px rgba(74, 91, 116, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        'panel-hover':
          '0 2px 4px rgba(15, 23, 42, 0.05), 0 16px 32px rgba(74, 91, 116, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      },
    },
  },
  plugins: [],
}
