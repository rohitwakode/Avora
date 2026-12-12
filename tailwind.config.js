/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        app: '#f5f5f7',
        surface: '#ffffff',
        accent: '#007aff',
        'accent-strong': '#0071e3',
        neutral: {
          50: '#fafafa',
          100: '#f2f2f7',
          200: '#e5e5ea',
          300: '#d1d1d6',
          400: '#8e8e93',
          500: '#8e8e93',
          600: '#636366',
          700: '#48484a',
          800: '#2c2c2e',
          900: '#1d1d1f',
          950: '#000000',
        },
        blue: {
          50: 'rgba(0, 122, 255, 0.08)',
          100: 'rgba(0, 122, 255, 0.16)',
          500: '#007aff',
          700: '#005ecb',
        },
        gray: {
          300: 'rgba(60, 60, 67, 0.18)',
          400: '#8e8e93',
          500: '#8e8e93',
          700: '#48484a',
          800: '#2c2c2e',
          900: '#1d1d1f',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'SF Pro Text',
          'Helvetica Neue',
          'sans-serif',
        ],
      },
      backgroundImage: {
        'apple-surface':
          'radial-gradient(ellipse at 50% -20%, rgba(0, 122, 255, 0.07), transparent 52%), linear-gradient(180deg, #f8f9fc 0%, #f5f5f7 100%)',
      },
      keyframes: {
        'page-enter': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'message-enter': {
          from: { opacity: '0', transform: 'translateY(7px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'toast-enter': {
          from: { opacity: '0', transform: 'translateY(12px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'page-enter': 'page-enter 420ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'message-enter': 'message-enter 240ms ease-out both',
        'toast-enter': 'toast-enter 260ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
      },
    },
  },
  plugins: [],
};
