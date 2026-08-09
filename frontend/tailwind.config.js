/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontWeight: {
        500: '500',
        700: '700',
        800: '800',
      },
      colors: {
        deep: 'rgb(var(--color-deep) / <alpha-value>)',
        panel: 'rgb(var(--color-panel) / <alpha-value>)',
        panel2: 'rgb(var(--color-panel2) / <alpha-value>)',
        gold: 'rgb(var(--color-gold) / <alpha-value>)',
        teal: 'rgb(var(--color-teal) / <alpha-value>)',
        cream: 'rgb(var(--color-cream) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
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
