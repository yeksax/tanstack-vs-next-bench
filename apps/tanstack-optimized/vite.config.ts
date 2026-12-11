import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'

const PAGES = Array.from({ length: 25 }, (_, i) => ({ path: `/products/${i}` }))

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    nitro({
      // Cache de resposta estilo ISR (stale-while-revalidate) para a API JSON, em processo.
      routeRules: { '/api/products/**': { swr: 3600 } },
      // Pré-renderização estática das páginas iguais para todos (pelo prerender do Nitro,
      // assim o HTML entra no manifest de assets públicos e é servido como arquivo).
      prerender: { routes: ['/', ...PAGES.map((p) => p.path)], crawlLinks: false },
    }),
    tanstackStart(),
    viteReact(),
  ],
})
