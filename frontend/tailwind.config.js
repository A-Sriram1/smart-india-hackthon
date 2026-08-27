/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ops: {
          bg: 'rgba(255, 255, 255, 0.65)',
          panel: 'rgba(255, 255, 255, 0.75)',
          surface: 'rgba(248, 250, 248, 0.75)',
          border: 'rgba(0, 0, 0, 0.12)',
          army: '#2f3e1a',
          'army-light': '#4b5320',
          red: '#b91c1c',
          'red-dark': '#991b1b',
          'red-light': 'rgba(185, 28, 28, 0.1)',
          green: '#15803d',
          amber: '#b45309',
          muted: '#4b5563',
          text: '#000000',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
