/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        orange: { DEFAULT: '#F07A1F', 600: '#D4640E' },
        mango: '#F2A516',
        melon: '#D9304F',
        lime: { DEFAULT: '#9BDB3A', 600: '#7BBF1E' },
        coconut: '#FBF4E8',
        paper: '#FFFDF8',
        ink: '#16281F',
        forest: { DEFAULT: '#0A3822', 800: '#10492F', 900: '#072A19', 950: '#04190F' },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 20px 60px -20px rgba(255,122,26,.55)',
        card: '0 30px 60px -30px rgba(7,42,33,.45)',
      },
    },
  },
  plugins: [],
}
