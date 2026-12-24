/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'emerald-soccer': '#10B981',
        'emerald-tint': '#BEFFDB',
        'emerald-deep': '#003824',
        'orange-basket': '#F97316',
        'orange-tint': '#FFEDE6',
        'orange-deep': '#341100',
        surface: '#FFFFFF',
        'surface-subtle': '#F8FAFC',
        'surface-container': '#F1F5F9',
        ink: '#0F172A',
        'ink-muted': '#475569',
        'outline-soft': '#E2E8F0',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        sans: ['"Instrument Sans"', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'monospace'],
      },
      borderRadius: { card: '16px' },
      boxShadow: {
        float: '0 8px 24px rgba(15, 23, 42, 0.12)',
        soft: '0 2px 10px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};