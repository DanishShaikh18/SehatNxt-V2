/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#4F8CFF',
        background: '#F8FAFC',
      },
      fontFamily: {
        'sans-medium': ['System'],
        'sans-bold': ['System'],
        'sans-extrabold': ['System'],
      },
    },
  },
  plugins: [],
};
