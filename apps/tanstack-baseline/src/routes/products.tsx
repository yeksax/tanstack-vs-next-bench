import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { getProducts } from '#/lib/data'

export const Route = createFileRoute('/products')({
  validateSearch: (s: Record<string, unknown>) => ({ page: Number(s.page ?? 0) || 0 }),
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ deps }) => getProducts(deps.page),
  component: Products,
})

function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>Added to cart: {n}</button>
}

function Products() {
  const products = Route.useLoaderData()
  return (
    <main>
      <h1>Products</h1>
      <Counter />
      <table>
        <thead>
          <tr><th>SKU</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Rating</th></tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.sku}</td>
              <td>{p.name}</td>
              <td>{p.category}</td>
              <td>${p.price.toFixed(2)}</td>
              <td className={p.stock < 20 ? 'low' : undefined}>{p.stock}</td>
              <td>{p.rating.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}
