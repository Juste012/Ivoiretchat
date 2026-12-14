/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ci: {
          orange: '#F77F00',
          'orange-dark': '#D96F00',
          green: '#009E60',
          'green-dark': '#007F4D',
        },
      },
      keyframes: {
        'slide-down': {
          '0%': { transform: 'translateY(-120%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(120%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        dot: {
          '0%, 80%, 100%': { opacity: '0.2' },
          '40%': { opacity: '1' },
        },
      },
      animation: {
        'slide-down': 'slide-down 0.35s ease-out',
        'slide-up': 'slide-up 0.35s ease-out',
        'fade-in': 'fade-in 0.2s ease-out',
        dot: 'dot 1.2s infinite',
      },
    },
  },
  plugins: [],
};
