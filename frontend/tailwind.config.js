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
          obsidian: '#0F1B17',
          ink: '#111C18',
          slate: '#52635C',
          teal: '#0F766E',
          'teal-hover': '#0B5D57',
          sage: '#E6F4F1',
          'sage-ink': '#0B5D57',
          terracotta: '#D95D39',
          stone: '#ECEEE8',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Noto Sans Myanmar"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Myanmar"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"Plus Jakarta Sans"', '"Inter"', '"Noto Sans Myanmar"', 'system-ui', 'sans-serif'],
      },
      borderColor: {
        hairline: 'rgba(17, 28, 24, 0.08)',
        'hairline-strong': 'rgba(17, 28, 24, 0.14)',
        'obsidian-hairline': 'rgba(255, 255, 255, 0.1)',
      },
      boxShadow: {
        atelier:
          '0 4px 20px -2px rgba(17, 28, 24, 0.05), 0 1px 3px rgba(17, 28, 24, 0.04)',
        'atelier-lg':
          '0 20px 44px -12px rgba(17, 28, 24, 0.12), 0 4px 14px -2px rgba(17, 28, 24, 0.05)',
        glass:
          '0 8px 30px -6px rgba(17, 28, 24, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.75)',
      },
      letterSpacing: {
        editorial: '-0.025em',
      },
    },
  },
  plugins: [],
};
