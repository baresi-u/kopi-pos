import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fbf6f1',
          100: '#f3e6d8',
          500: '#a8703f',
          600: '#8b5a31',
          700: '#6f4727',
          900: '#3b2614',
        },
      },
    },
  },
  plugins: [],
};

export default config;
