export default {
  content: ['./frontend/index.html', './frontend/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        crest: ['Cinzel', 'MedievalSharp', 'serif'],
        thai: ['Noto Serif Thai', 'serif']
      },
      colors: {
        timber: { deep: '#1a110b', dark: '#2a1b12', oak: '#3e271a', warm: '#573824', edge: '#734b31' },
        vellum: { bright: '#f6edd9', base: '#efe3c8', aged: '#e2d1ae', shadow: '#cbb489', ink: '#2b1d12', faded: '#5e4532' },
        brass: { light: '#e4be76', base: '#b8863b', dark: '#7c551e' },
        wax: { crimson: '#8f2019', deep: '#5c110c' }
      }
    }
  },
  plugins: []
};
