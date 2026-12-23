import type { Config } from 'tailwindcss';

// The colours change with the theme, see app/globals.css.
const token = (name: string) => `var(--${name})`;

const config: Config = {
  content: ['./app/**/*.tsx', './components/**/*.tsx', './hooks/**/*.tsx'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      page: token('page'),
      surface: token('surface'),
      sunken: token('sunken'),
      line: token('line'),
      edge: token('edge'),
      ink: token('ink'),
      muted: token('muted'),
      accent: { DEFAULT: token('accent'), strong: token('accent-strong') },
      'on-accent': token('on-accent'),
      today: token('today'),
      'on-today': token('on-today'),
      danger: token('danger'),
      'on-danger': token('on-danger'),
    },
    fontSize: {
      sm: ['0.9375rem', '1.25rem'],
      base: ['1.0625rem', '1.5rem'],
      lg: ['1.1875rem', '1.625rem'],
      xl: ['1.375rem', '1.75rem'],
      '2xl': ['1.875rem', '2.125rem'],
      '3xl': ['clamp(2.25rem, 1.4rem + 3.6vw, 4rem)', '1.02'],
    },
    extend: {
      fontFamily: { sans: ['var(--font-sans)', 'Arial Narrow', 'sans-serif'] },
      boxShadow: { overlay: token('shadow') },
    },
  },
};

export default config;
