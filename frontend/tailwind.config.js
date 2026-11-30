/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Design system exact colors
        background: '#080D19',
        sidebar: '#0B1220',
        panel: '#111B2D',
        border: '#263449',
        primary: '#2DD4BF',
        secondary: '#A78BFA',
        textPrimary: '#F1F5F9',
        textMuted: '#94A3B8',
        textDim: '#64748B',
        // Aliases for existing usage
        navy: {
          900: '#080D19',
          950: '#05080C',
        },
        slate: {
          900: '#0B1220',
          950: '#080D19',
          800: '#111B2D',
          700: '#1E2A3A',
          600: '#263449',
          500: '#334155',
          400: '#94A3B8',
          300: '#CBD5E1',
          200: '#E2E8F0',
          100: '#F1F5F9',
        },
        teal: {
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
        },
        violet: {
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
        },
        red: {
          500: '#EF4444',
          600: '#DC2626',
        },
        green: {
          500: '#22C55E',
          600: '#16A34A',
        },
        yellow: {
          500: '#EAB308',
          600: '#CA8A04',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'marquee': 'marquee 20s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-100%)' },
        },
      },
    },
  },
  plugins: [],
}
