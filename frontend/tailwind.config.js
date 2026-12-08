/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#060D1F',
          900: '#0B152B',
          800: '#102040',
          700: '#172B54',
          600: '#1E3A6E',
          500: '#2A4E8F',
        },
        calm: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#060d1f',
        },
      },
      keyframes: {
        breathePulse: {
          '0%, 100%': { transform: 'scale(0.95)', opacity: '0.85' },
          '50%': { transform: 'scale(1.06)', opacity: '1' },
        },
      },
      animation: {
        'breathe-soft': 'breathePulse 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
