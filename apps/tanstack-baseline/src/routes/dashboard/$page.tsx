import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { fetchDashboard } from '#/server/fns'

// Baseline: página personalizada renderizada a cada request, sem cache nenhum.
export const Route = createFileRoute('/dashboard/$page')({
  loader: ({ params }) => fetchDashboard({ data: { page: Number(params.page) } }),
  component: Dashboard,
})

function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>Added to cart: {n}</button>
}

function Dashboard() {
  const { user, cart, products } = Route.useLoaderData()
  return (
    <main>
      <h1>Your dashboard</h1>
      <p>Welcome back, {user}. You have {cart} items in your cart.</p>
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
