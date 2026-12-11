import { createServerFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'
import { getProducts } from '#/lib/data'

// Baseline: lê o cookie e consulta o banco (simulado) a cada request.
export const fetchDashboard = createServerFn({ method: 'GET' })
  .validator((d: { page: number }) => d)
  .handler(async ({ data }) => ({
    user: getCookie('user') ?? 'guest',
    cart: Number(getCookie('cart') ?? 0),
    products: await getProducts(data.page),
  }))
