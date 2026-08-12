import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// O GitHub Pages serve o site em /<repositório>/, então o base precisa casar com o nome
// do repositório. Localmente ele é `/`, e é isso que o `npm run dev` usa.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    // O SheetJS é grande e vai inteiro para o worker. Sem isso o aviso de chunk polui o log.
    chunkSizeWarningLimit: 1200,
  },
})
