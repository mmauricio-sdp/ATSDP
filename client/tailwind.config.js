/** @type {import('tailwindcss').Config} */
// Los colores salen de variables CSS (src/index.css): para cambiar la paleta
// de toda la intranet solo se editan esos valores.
const rgb = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const palette = (prefix) => Object.fromEntries(steps.map((s) => [s, rgb(`${prefix}-${s}`)]));

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: { brand: palette('brand'), slate: palette('slate'), sun: palette('sun') },
    },
  },
  plugins: [],
};
