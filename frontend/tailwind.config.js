/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontWeight: {
        500: '500',
        700: '700',
        800: '800',
      },
      colors: {
        deep: '#12181F',
        panel: '#1B2430',
        panel2: '#232E3D',
        gold: '#E8A33D',
        teal: '#2BB3A3',
        cream: '#F2EFE9',
        muted: '#8B94A3',
      },
      fontFamily: {
        display: ['Cairo', 'sans-serif'],
        body: ['Tajawal', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
