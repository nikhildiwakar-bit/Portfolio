/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        orange: { DEFAULT: '#FF7A1A', 600: '#E8620A' },
        mango: '#FFC83D',
        melon: '#FF3D5A',
        lime: { DEFAULT: '#9BDB3A', 600: '#7BBF1E' },
        coconut: '#FFF8EC',
        forest: { DEFAULT: '#0B3B2E', 800: '#0F4A3A', 900: '#072A21', 950: '#041A14' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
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
