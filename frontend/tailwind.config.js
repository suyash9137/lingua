const rgb = (name) => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: rgb('paper'),
        surface: rgb('surface'),
        'surface-subtle': rgb('surface-subtle'),
        ink: rgb('ink'),
        'ink-muted': rgb('ink-muted'),
        line: rgb('line'),
        brand: rgb('brand'),
        'brand-soft': rgb('brand-soft'),
        sun: rgb('sun'),
        danger: rgb('danger'),
        'danger-soft': rgb('danger-soft'),
        ok: rgb('ok'),
        'ok-soft': rgb('ok-soft'),
        warn: rgb('warn'),
        'warn-soft': rgb('warn-soft'),
      },
      fontFamily: {
        display: ["'Anek Latin'", "'Noto Sans'", 'system-ui', 'sans-serif'],
        sans: [
          "'Noto Sans'",
          "'Noto Sans Devanagari'",
          "'Noto Sans Bengali'",
          "'Noto Sans Gujarati'",
          "'Noto Sans Gurmukhi'",
          "'Noto Sans Oriya'",
          "'Noto Sans Tamil'",
          "'Noto Sans Telugu'",
          "'Noto Sans Kannada'",
          "'Noto Sans Malayalam'",
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        orb: '0 8px 24px rgba(22, 38, 44, 0.08)',
        sheet: '0 16px 48px rgba(22, 38, 44, 0.14)',
      },
    },
  },
  plugins: [],
}
