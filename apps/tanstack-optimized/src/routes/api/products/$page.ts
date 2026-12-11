import { createFileRoute } from '@tanstack/react-router'
import { getProductsCached } from '#/server/products'

// API JSON: dados em cache + cache de resposta SWR do Nitro (veja routeRules no vite.config.ts).
export const Route = createFileRoute('/api/products/$page')({
  server: {
    handlers: {
      GET: async ({ params }) => Response.json(await getProductsCached(Number(params.page))),
    },
  },
})
