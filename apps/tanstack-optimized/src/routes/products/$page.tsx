import { createFileRoute } from '@tanstack/react-router'
import { fetchProducts } from '#/server/fns'
import { Counter, ProductTable } from '#/components/ui'

// Catálogo, igual para todo visitante: pré-renderizado para cada página no build.
export const Route = createFileRoute('/products/$page')({
  loader: ({ params }) => fetchProducts({ data: { page: Number(params.page) } }),
  headers: () => ({ 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' }),
  component: Products,
})

function Products() {
  const products = Route.useLoaderData()
  return (
    <main>
      <h1>Products</h1>
      <Counter />
      <ProductTable products={products} />
    </main>
  )
}
