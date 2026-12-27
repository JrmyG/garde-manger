import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages sert l'app dans un sous-dossier qui porte le nom du dépôt.
  base: '/garde-manger/',
  plugins: [vue()],
  // strictPort : l'adresse fait partie de l'identité des données du navigateur.
  // Changer de port en silence donnerait l'impression de les avoir perdues.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
    // La CI tourne en UTC : sans ça, une erreur de fuseau n'y apparaîtrait pas.
    env: { TZ: 'Europe/Paris' },
  },
})
