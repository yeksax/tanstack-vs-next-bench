import { createServerFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'
import { getProductsCached } from './products'

export const fetchProducts = createServerFn({ method: 'GET' })
  .validator((d: { page: number }) => d)
  .handler(({ data }) => getProductsCached(data.page))

export const fetchDashboard = createServerFn({ method: 'GET' })
  .validator((d: { page: number }) => d)
  .handler(async ({ data }) => ({
    user: getCookie('user') ?? 'guest',
    cart: Number(getCookie('cart') ?? 0),
    products: await getProductsCached(data.page),
  }))
