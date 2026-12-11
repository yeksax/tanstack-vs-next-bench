import { defineCachedFunction } from 'nitro/cache'
import { getProducts } from '#/lib/data'

// Cache de dados (Nitro): uma consulta ao banco por página por hora, compartilhada por todos os requests.
export const getProductsCached = defineCachedFunction((page: number) => getProducts(page), {
  name: 'products',
  maxAge: 60 * 60,
  swr: true,
  getKey: (page: number) => String(page),
})
