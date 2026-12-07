export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#f1f4f9', 100: '#dde4ef', 200: '#b9c6dc', 700: '#14305a', 800: '#0f2548', 900: '#0b1b36', 950: '#07122a' },
        gold: { 300: '#e8cf8a', 400: '#dcb95c', 500: '#c9a23f', 600: '#a8832a' },
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'], serif: ['Georgia', 'serif'] },
    },
  },
  plugins: [],
};
