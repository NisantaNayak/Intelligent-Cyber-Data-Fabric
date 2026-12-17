/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  safelist: [{ pattern: /^(text|bg)-(teal|ai|store|amber|crit|warm|muted)$/ }],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        raised: 'rgb(var(--raised) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        fg: 'rgb(var(--fg) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        teal: 'rgb(var(--teal) / <alpha-value>)',
        ai: 'rgb(var(--ai) / <alpha-value>)',
        store: 'rgb(var(--store) / <alpha-value>)',
        amber: 'rgb(var(--amber) / <alpha-value>)',
        crit: 'rgb(var(--crit) / <alpha-value>)',
        warm: 'rgb(var(--warm) / <alpha-value>)',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'sans-serif'], mono: ['JetBrains Mono', 'Consolas', 'monospace'] },
    },
  },
  plugins: [],
}
