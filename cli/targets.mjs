// Os quatro alvos do benchmark e as quatro rotas lógicas que todo alvo serve.

export const ROUTES = {
  home: {
    en: { label: 'Home page', tiny: 'Home', note: 'SSR or prerendered' },
    pt: { label: 'Página inicial', tiny: 'Inicial', note: 'SSR ou pré-renderizada' },
  },
  products: {
    en: { label: 'Product catalog', tiny: 'Catalog', note: '200 rows, same for all' },
    pt: { label: 'Catálogo de produtos', tiny: 'Catálogo', note: '200 linhas, igual p/ todos' },
  },
  dashboard: {
    en: { label: 'Personalized dashboard', tiny: 'Dashboard', note: 'reads cookies + 200 rows' },
    pt: { label: 'Dashboard personalizado', tiny: 'Dashboard', note: 'lê cookies + 200 linhas' },
  },
  api: {
    en: { label: 'JSON API', tiny: 'JSON API', note: '200 rows, ~22 KB' },
    pt: { label: 'API JSON', tiny: 'API JSON', note: '200 linhas, ~22 KB' },
  },
}

export const COOKIE = 'user=ana; cart=4'

const tanstackStart = { cmd: 'node', args: ['.output/server/index.mjs'], hostEnv: 'HOST', deployDir: '.output' }
const nextStart = { cmd: 'node', args: ['.next/standalone/server.js'], hostEnv: 'HOSTNAME', deployDir: '.next/standalone' }

export const TARGETS = {
  'tanstack-optimized': {
    aliases: ['to', 'tso', 'tanstack-opt'],
    variant: 'optimized',
    framework: 'tanstack',
    dir: 'apps/tanstack-optimized',
    dataFile: 'src/lib/data.ts',
    versionPkg: '@tanstack/react-start',
    port: 4411,
    ...tanstackStart,
    routes: { home: '/', products: '/products/3', dashboard: '/dashboard/3', api: '/api/products/3' },
    label: { en: 'TanStack Start · optimized', pt: 'TanStack Start · otimizado' },
  },
  'next-optimized': {
    aliases: ['no', 'nxo', 'next-opt'],
    variant: 'optimized',
    framework: 'next',
    dir: 'apps/next-optimized',
    dataFile: 'lib/data.ts',
    versionPkg: 'next',
    port: 4412,
    ...nextStart,
    routes: { home: '/', products: '/products/3', dashboard: '/dashboard/3', api: '/api/products/3' },
    label: { en: 'Next.js · optimized', pt: 'Next.js · otimizado' },
  },
  'tanstack-baseline': {
    aliases: ['tb', 'tsb', 'tanstack'],
    variant: 'baseline',
    framework: 'tanstack',
    dir: 'apps/tanstack-baseline',
    dataFile: 'src/lib/data.ts',
    versionPkg: '@tanstack/react-start',
    port: 4413,
    ...tanstackStart,
    routes: { home: '/', products: '/products?page=3', dashboard: '/dashboard/3', api: '/api/products?page=3' },
    label: { en: 'TanStack Start · baseline', pt: 'TanStack Start · baseline' },
  },
  'next-baseline': {
    aliases: ['nb', 'nxb', 'next'],
    variant: 'baseline',
    framework: 'next',
    dir: 'apps/next-baseline',
    dataFile: 'lib/data.ts',
    versionPkg: 'next',
    port: 4414,
    ...nextStart,
    routes: { home: '/', products: '/products?page=3', dashboard: '/dashboard/3', api: '/api/products?page=3' },
    label: { en: 'Next.js · baseline', pt: 'Next.js · baseline' },
  },
}

/** Resolve "all", ids e apelidos numa lista ordenada e sem repetição de ids de alvo. */
export function resolveTargets(input) {
  const ids = Object.keys(TARGETS)
  if (!input || input.trim() === 'all') return ids
  const out = []
  for (const raw of input.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    const id = ids.find((k) => k === raw || TARGETS[k].aliases.includes(raw)) ?? ids[Number(raw) - 1]
    if (!id) throw new Error(`Alvo desconhecido "${raw}". Use um destes: ${ids.join(', ')} (ou os apelidos ${ids.map((k) => TARGETS[k].aliases[0]).join(', ')}).`)
    if (!out.includes(id)) out.push(id)
  }
  // Mantém a mesma ordem das versões em todos os relatórios.
  return ids.filter((id) => out.includes(id))
}

export function resolveRoutes(input) {
  const ids = Object.keys(ROUTES)
  if (!input || input.trim() === 'all') return ids
  const out = input.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  for (const r of out) if (!ids.includes(r)) throw new Error(`Rota desconhecida "${r}". Use: ${ids.join(', ')}.`)
  return ids.filter((id) => out.includes(id))
}
