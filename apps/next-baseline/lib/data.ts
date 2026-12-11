// Fonte única da camada de dados. O CLI copia este arquivo para todos os apps antes
// de compilar (apps/*/lib/data.ts e apps/*/src/lib/data.ts) — edite aqui.
//
// Simula um banco: toda consulta espera DB_LATENCY_MS (padrão 10 ms), para o cache de
// dados fazer diferença como faria com um banco real. Mude por execução com
// `--db-latency <ms>` (o CLI passa como variável de ambiente para builds e servidores).
export type Product = {
  id: number
  sku: string
  name: string
  category: string
  price: number
  stock: number
  rating: number
}

const CATEGORIES = ['Audio', 'Cameras', 'Laptops', 'Phones', 'Wearables', 'Gaming', 'Home', 'Storage']
const ADJ = ['Ultra', 'Pro', 'Lite', 'Max', 'Mini', 'Air', 'Neo', 'Prime']
const NOUN = ['Speaker', 'Lens', 'Book', 'Phone', 'Watch', 'Pad', 'Hub', 'Drive']

const ALL: Product[] = Array.from({ length: 5000 }, (_, i) => ({
  id: i + 1,
  sku: `SKU-${(i * 7919).toString(36).toUpperCase().padStart(6, '0')}`,
  name: `${ADJ[i % ADJ.length]} ${NOUN[(i * 3) % NOUN.length]} ${i + 1}`,
  category: CATEGORIES[(i * 5) % CATEGORIES.length],
  price: Math.round(((i * 37) % 2000) + 9.99) / 1,
  stock: (i * 13) % 250,
  rating: ((i * 17) % 50) / 10,
}))

export const PAGE_COUNT = 25

function dbLatencyMs(): number {
  const v = typeof process !== 'undefined' ? process.env?.DB_LATENCY_MS : undefined
  const n = Number(v ?? 10)
  return Number.isFinite(n) && n >= 0 ? n : 10
}

/** Consulta simulada: espera DB_LATENCY_MS e devolve 200 linhas da página pedida. */
export async function getProducts(page: number): Promise<Product[]> {
  const p = Number.isFinite(page) ? Math.abs(Math.trunc(page)) % PAGE_COUNT : 0
  const ms = dbLatencyMs()
  if (ms > 0) await new Promise((r) => setTimeout(r, ms))
  return ALL.slice(p * 200, p * 200 + 200)
}
