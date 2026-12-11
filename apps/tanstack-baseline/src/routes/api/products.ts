import { createFileRoute } from '@tanstack/react-router'
import { getProducts } from '#/lib/data'

export const Route = createFileRoute('/api/products')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? 0)
        return Response.json(await getProducts(page))
      },
    },
  },
})
