/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        field: { green: '#16a34a', amber: '#d97706', red: '#dc2626' },
        brand: { blue: '#1d4ed8' },
      },
      spacing: {
        'touch': '3rem',    // 48px — minimum touch target
        'touch-lg': '4rem', // 64px — glove-friendly
      },
    },
  },
  plugins: [],
};