// CSS variables also resolve inside lazy route chunks and native dialogs.
const tokens = (prefix, names) => Object.fromEntries(
  names.map(name => [name, `var(--${prefix}${name})`])
);

module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx}'
  ],
  theme: {
    extend: {
      fontFamily: { sans: 'var(--font-body)', ...tokens('font-', ['display', 'mono', 'urdu']) },
      fontSize: tokens('fs-', ['page', 'heading', 'body', 'sm', 'data']),
      spacing: tokens('space-', [1, 2, 3, 4, 5, 6, 8, 10, 12, 16]),
      maxWidth: { container: 'var(--container-max)', reading: 'var(--measure)' },
      borderRadius: tokens('radius-', ['sm', 'md', 'lg', 'xl', '2xl', 'pill']),
      boxShadow: tokens('shadow-', [1, 2, 3, 'brand']),
      transitionDuration: tokens('dur-', ['fast', 'base', 'slow']),
      zIndex: tokens('z-', ['base', 'sticky', 'nav', 'popover', 'toast']),
      colors: {
        ...tokens('', ['bg', 'surface', 'surface-2', 'surface-3', 'surface-elevated', 'paper-surface',
          'text', 'text-muted', 'text-subtle', 'placeholder', 'border', 'field-edge', 'focus-outline',
          'accent', 'accent-ink', 'brand-2', 'on-brand', 'backdrop-scrim',
          'success', 'success-ink', 'warning', 'warning-ink', 'danger', 'danger-ink', 'info', 'info-ink']),
        primary: 'var(--brand)',
        'primary-hover': 'var(--brand-hover)',
        'primary-light': 'var(--brand-soft)',
        dark: 'var(--code-bg)',
        brand: {
          DEFAULT: 'var(--brand)',
          50: 'var(--brand-soft)', 100: 'var(--brand-soft-2)',
          400: 'var(--brand-light)', 500: 'var(--brand-2)', 600: 'var(--brand-hover)',
          700: 'var(--brand)', 800: 'var(--brand-ink)', 900: 'var(--brand-deep)'
        }
      }
    }
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('@tailwindcss/forms'),
    require('@tailwindcss/aspect-ratio')
  ]
};
