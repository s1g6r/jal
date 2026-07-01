/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: '#0b4f6c',
        risklow: '#2e7d32',
        riskmed: '#b26a00',
        riskhigh: '#c62828',
      },
    },
  },
  plugins: [],
};
