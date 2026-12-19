/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0D0C0A',
        carbon: '#14120F',
        surface: '#1A1713',
        'surface-2': '#221E19',
        wire: '#322C24',
        'wire-bright': '#4A4034',
        ivory: '#F2ECE1',
        stone: '#9C9385',
        copper: '#E07A38',
        'copper-bright': '#F5A562',
        'copper-dim': '#8C4A1E',
        patina: '#3AB7A8',
        'patina-bright': '#6FE0D2',
        brass: '#D8AD4B',
        rust: '#E25548',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.95)', opacity: '0.8' },
          '70%': { transform: 'scale(1.18)', opacity: '0' },
          '100%': { transform: 'scale(1.18)', opacity: '0' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'shimmer-bar': {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        'wave-slide': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite',
        'float-slow': 'float-slow 5s ease-in-out infinite',
        'shimmer-bar': 'shimmer-bar 2.8s linear infinite',
        'wave-slide': 'wave-slide 14s linear infinite',
      },
    },
  },
  plugins: [],
}
