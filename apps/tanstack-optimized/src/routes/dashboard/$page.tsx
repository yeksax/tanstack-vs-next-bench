import { createFileRoute } from '@tanstack/react-router'
import { fetchDashboard } from '#/server/fns'
import { Counter, ProductTable } from '#/components/ui'

// Página personalizada: SSR por request (lê cookies); as linhas vêm do cache
// compartilhado do Nitro, então só o render acontece por request.
export const Route = createFileRoute('/dashboard/$page')({
  loader: ({ params }) => fetchDashboard({ data: { page: Number(params.page) } }),
  headers: () => ({ 'Cache-Control': 'private, no-store' }),
  component: Dashboard,
})

function Dashboard() {
  const { user, cart, products } = Route.useLoaderData()
  return (
    <main>
      <h1>Your dashboard</h1>
      <p>Welcome back, {user}. You have {cart} items in your cart.</p>
      <Counter />
      <ProductTable products={products} />
    </main>
  )
}
