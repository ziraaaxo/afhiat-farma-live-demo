/** Konfigurasi Tailwind CSS - nilai diambil dari docs/tokens.css (Dark Glassmorphism + Merah Logo). */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: {
          bg: 'rgb(var(--color-canvas-bg-rgb) / <alpha-value>)',
          sidebar: 'rgb(var(--color-canvas-sidebar-rgb) / <alpha-value>)',
          surface: 'rgb(var(--color-canvas-surface-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--color-canvas-subtle-rgb) / <alpha-value>)',
        },
        ink: {
          main: 'rgb(var(--color-text-main-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--color-text-secondary-rgb) / <alpha-value>)',
          muted: 'rgb(var(--color-text-muted-rgb) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--color-border-subtle-rgb) / <alpha-value>)',
          focus: 'var(--color-border-focus)',
        },
        brand: {
          DEFAULT: 'rgb(var(--color-primary-rgb) / <alpha-value>)',
          crimson: 'rgb(var(--color-primary-crimson-rgb) / <alpha-value>)',
          hover: 'rgb(var(--color-primary-hover-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--color-primary-subtle-rgb) / <alpha-value>)',
          'subtle-border': 'var(--color-primary-subtle-border)',
          foreground: 'rgb(var(--color-primary-foreground-rgb) / <alpha-value>)',
        },
        status: {
          safe: 'rgb(var(--status-dot-safe-rgb) / <alpha-value>)',
          attention: 'rgb(var(--status-dot-attention-rgb) / <alpha-value>)',
          return: 'rgb(var(--status-dot-return-rgb) / <alpha-value>)',
          'text-safe': 'var(--status-text-safe)',
          'text-attention': 'var(--status-text-attention)',
        },
      },
      fontFamily: {
        brand: 'var(--font-family-brand)',
        heading: 'var(--font-family-heading)',
        body: 'var(--font-family-body)',
      },
      fontSize: {
        caption: ['var(--font-size-caption)', { lineHeight: 'var(--line-height-caption)' }],
        body: ['var(--font-size-body)', { lineHeight: 'var(--line-height-body)' }],
        h3: ['var(--font-size-h3)', { lineHeight: 'var(--line-height-h3)' }],
        h2: ['var(--font-size-h2)', { lineHeight: 'var(--line-height-h2)' }],
        h1: ['var(--font-size-h1)', { lineHeight: 'var(--line-height-h1)' }],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        subtle: 'var(--shadow-subtle)',
        card: 'var(--shadow-card)',
        hover: 'var(--shadow-hover)',
      },
      spacing: {
        'pill-h': 'var(--pill-tag-height)',
        'btn-sm': 'var(--btn-height-sm)',
        'btn-md': 'var(--btn-height-md)',
        'btn-lg': 'var(--btn-height-lg)',
        navbar: 'var(--navbar-height)',
        section: 'var(--spacing-16)',
      },
      transitionTimingFunction: {
        fast: 'var(--transition-fast)',
        normal: 'var(--transition-normal)',
      },
      transitionDuration: {
        fast: '150ms',
        normal: '200ms',
      },
    },
  },
  plugins: [],
};
