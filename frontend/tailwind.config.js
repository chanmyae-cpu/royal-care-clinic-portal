/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        clinic: {
          canvas: '#F7F8F6',
          surface: '#FFFFFF',
          obsidian: '#0A0A0A',
          ink: '#0A0A0A',
          slate: '#475550',
          teal: '#0F766E',
          'teal-hover': '#0B5D57',
          sage: '#E6F7F2',
          'sage-ink': '#0B5D57',
          terracotta: '#D95D39',
          stone: '#ECEEE8',
        },
        mint: {
          DEFAULT: '#00D4A4',
          deep: '#00B48A',
          soft: '#7CEBCB',
          sky: '#87A8C8',
          cream: '#F5E9D8',
          darkFrom: '#1A3D4A',
          darkTo: '#2D5A4F',
          tag: '#3772CF',
          orange: '#F55A3C',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Noto Sans Myanmar"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Myanmar"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"Plus Jakarta Sans"', '"Inter"', '"Noto Sans Myanmar"', 'system-ui', 'sans-serif'],
      },
      borderColor: {
        hairline: 'rgba(10, 10, 10, 0.08)',
        'hairline-strong': 'rgba(10, 10, 10, 0.14)',
        'obsidian-hairline': 'rgba(255, 255, 255, 0.12)',
      },
      boxShadow: {
        atelier:
          '0 4px 20px -2px rgba(10, 10, 10, 0.05), 0 1px 3px rgba(10, 10, 10, 0.04)',
        'atelier-lg':
          '0 20px 44px -12px rgba(10, 10, 10, 0.12), 0 4px 14px -2px rgba(10, 10, 10, 0.05)',
        'atelier-xl':
          '0 24px 48px -8px rgba(0, 0, 0, 0.12), 0 6px 18px -4px rgba(10, 10, 10, 0.06)',
        mockup:
          '0 24px 48px -8px rgba(0, 0, 0, 0.12), 0 4px 16px -4px rgba(10, 10, 10, 0.06)',
        'mint-glow':
          '0 10px 28px -4px rgba(0, 212, 164, 0.22), 0 2px 8px rgba(0, 212, 164, 0.10)',
        glass:
          '0 8px 30px -6px rgba(10, 10, 10, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
      },
      letterSpacing: {
        editorial: '-0.025em',
      },
    },
  },
  plugins: [],
};
