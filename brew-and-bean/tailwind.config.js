/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        espresso: { DEFAULT: '#2B1710', 900: '#160D09', 800: '#2B1710', 700: '#3f2619', 600: '#573627' },
        cream: { DEFAULT: '#F5EBDD', 50: '#faf4ea', 100: '#F5EBDD', 200: '#ecdcc4' },
        beige: { DEFAULT: '#D9C3A5', 300: '#e6d6bd', 400: '#D9C3A5', 500: '#c3ad88' },
        caramel: { DEFAULT: '#B87945', 400: '#cf9560', 500: '#B87945', 600: '#96602f' },
        olive: { DEFAULT: '#6b705c', 400: '#8a8f76', 500: '#6b705c', 600: '#555a47' },
        ink: '#160D09',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-14px)' } },
        steam: {
          '0%': { opacity: 0, transform: 'translateY(10px) scaleX(1)' },
          '40%': { opacity: 0.7 },
          '100%': { opacity: 0, transform: 'translateY(-46px) scaleX(1.4)' },
        },
      },
      animation: { float: 'float 7s ease-in-out infinite', steam: 'steam 4s ease-out infinite' },
    },
  },
  plugins: [],
}
