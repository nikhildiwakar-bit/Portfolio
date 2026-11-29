/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        espresso: { DEFAULT: '#2a1a12', 900: '#1a0f0a', 800: '#2a1a12', 700: '#3d271b', 600: '#54372a' },
        cream: { DEFAULT: '#f7f0e4', 50: '#fbf8f2', 100: '#f7f0e4', 200: '#efe4d0' },
        beige: { DEFAULT: '#d9c7a8', 300: '#e4d6bc', 400: '#d9c7a8', 500: '#c3ad88' },
        caramel: { DEFAULT: '#c68a4a', 400: '#d9a066', 500: '#c68a4a', 600: '#a96f35' },
        olive: { DEFAULT: '#6b705c', 400: '#8a8f76', 500: '#6b705c', 600: '#555a47' },
        ink: '#0e0a08',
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
