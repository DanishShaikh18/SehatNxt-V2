/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  plugins: [require('tailwindcss-animate')],
  theme: {
    extend: {
      fontFamily: {
        // This makes 'Plus Jakarta Sans' the primary font
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        jakarta: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      keyframes: {
        "spring-pop": {
          "0%": { opacity: "0", transform: "scale(0.3)" },
          "70%": { transform: "scale(1.05)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "content-slide": {
          "0%": { opacity: "0", transform: "translateY(30px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "bounce-slow": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      animation: {
        // spring-pop: 0.8s duration with a bouncy cubic-bezier
        "spring-pop": "spring-pop 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
        // content-slide: Starts after logo (0.6s delay)
        "content-slide": "content-slide 0.8s ease-out 0.6s forwards",
        // fade-in-late: Sub-branding appears last
        "fade-in-late": "fade-in 1s ease-out 1.2s forwards",
        "bounce-slow": "bounce-slow 3s ease-in-out infinite",
      },
    },
  },
}