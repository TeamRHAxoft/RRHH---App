/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Celeste del sitio de RRHH (Tango AI software)
        brand: {
          50: '#EBF7FD',
          100: '#D3EEFA',
          200: '#A8DDF5',
          300: '#72C8EE',
          400: '#3DB3E6',
          500: '#1FA3DF',
          600: '#158BC4',
          700: '#11709E',
          800: '#0F5B80',
          900: '#0C4866',
        },
        ink: {
          DEFAULT: '#1A2733',
          2: '#4A5C6A',
          3: '#8A9BAA',
        },
        line: {
          DEFAULT: '#D4E2EF',
          strong: '#B0C8DE',
        },
      },
      fontFamily: {
        sans: ['Montserrat', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
