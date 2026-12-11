// Os quatro alvos do benchmark e as quatro rotas lógicas que todo alvo serve.
// A cor acompanha o alvo, nunca a posição (slots categóricos 1–4, ordem validada).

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
    en: { label: 'JSON API', tiny: 'API', note: '200 rows, ~22 KB' },
    pt: { label: 'API JSON', tiny: 'API', note: '200 linhas, ~22 KB' },
  },
}

export const COOKIE = 'user=ana; cart=4'

const tanstackStart = { cmd: 'node', args: ['.output/server/index.mjs'], hostEnv: 'HOST', deployDir: '.output' }
const nextStart = { cmd: 'node', args: ['.next/standalone/server.js'], hostEnv: 'HOSTNAME', deployDir: '.next/standalone' }

export const TARGETS = {
  'tanstack-optimized': {
    aliases: ['to', 'tso', 'tanstack-opt'],
    slot: 1,
    framework: 'tanstack',
    dir: 'apps/tanstack-optimized',
    dataFile: 'src/lib/data.ts',
    versionPkg: '@tanstack/react-start',
    port: 4411,
    ...tanstackStart,
    routes: { home: '/', products: '/products/3', dashboard: '/dashboard/3', api: '/api/products/3' },
    label: { en: 'TanStack Start · optimized', pt: 'TanStack Start · otimizado' },
    notes: {
      en: [
        'Home + catalog prerendered by Nitro (<code>prerender.routes</code>), served as static files with ETag',
        'Dashboard: SSR per request (cookie read in a <code>createServerFn</code>), rows from a shared Nitro <code>defineCachedFunction</code> (1 h, SWR)',
        'API: cached data + Nitro <code>routeRules: { swr: 3600 }</code> full-response cache',
        'Per-route <code>Cache-Control</code> headers for a CDN',
      ],
      pt: [
        'Inicial + catálogo pré-renderizados pelo Nitro (<code>prerender.routes</code>), servidos como arquivo com ETag',
        'Dashboard: SSR por request (cookie lido num <code>createServerFn</code>), linhas de um <code>defineCachedFunction</code> do Nitro (1 h, SWR)',
        'API: dados em cache + <code>routeRules: { swr: 3600 }</code> do Nitro guardando a resposta inteira',
        'Headers <code>Cache-Control</code> por rota para CDN',
      ],
    },
  },
  'next-optimized': {
    aliases: ['no', 'nxo', 'next-opt'],
    slot: 2,
    framework: 'next',
    dir: 'apps/next-optimized',
    dataFile: 'lib/data.ts',
    versionPkg: 'next',
    port: 4412,
    ...nextStart,
    routes: { home: '/', products: '/products/3', dashboard: '/dashboard/3', api: '/api/products/3' },
    label: { en: 'Next.js · optimized', pt: 'Next.js · otimizado' },
    notes: {
      en: [
        '<code>cacheComponents: true</code> + <code>partialPrefetching</code> (the <code>create-next-app</code> default)',
        'Home prerendered; catalog via <code>generateStaticParams</code> + <code>"use cache"</code> / <code>cacheLife("hours")</code>',
        'Dashboard: Partial Prerendering — static shell + cached table, cookie greeting streamed inside <code>&lt;Suspense&gt;</code>',
        'API: route handler + <code>generateStaticParams</code> + <code>"use cache"</code> data, prerendered at build',
      ],
      pt: [
        '<code>cacheComponents: true</code> + <code>partialPrefetching</code> (padrão do <code>create-next-app</code>)',
        'Inicial pré-renderizada; catálogo com <code>generateStaticParams</code> + <code>"use cache"</code> / <code>cacheLife("hours")</code>',
        'Dashboard: Partial Prerendering — shell estático + tabela em cache, saudação via cookie em <code>&lt;Suspense&gt;</code>',
        'API: route handler + <code>generateStaticParams</code> + dados com <code>"use cache"</code>, pré-renderizado no build',
      ],
    },
  },
  'tanstack-baseline': {
    aliases: ['tb', 'tsb', 'tanstack'],
    slot: 3,
    framework: 'tanstack',
    dir: 'apps/tanstack-baseline',
    dataFile: 'src/lib/data.ts',
    versionPkg: '@tanstack/react-start',
    port: 4413,
    ...tanstackStart,
    routes: { home: '/', products: '/products?page=3', dashboard: '/dashboard/3', api: '/api/products?page=3' },
    label: { en: 'TanStack Start · baseline', pt: 'TanStack Start · baseline' },
    notes: {
      en: ['Every route rendered on every request, no caching', 'Route <code>loader</code>s; dashboard reads the cookie in a <code>createServerFn</code>', 'Server route for the API'],
      pt: ['Toda rota renderizada a cada request, sem cache', '<code>loader</code> de rota; dashboard lê o cookie num <code>createServerFn</code>', 'Server route para a API'],
    },
  },
  'next-baseline': {
    aliases: ['nb', 'nxb', 'next'],
    slot: 4,
    framework: 'next',
    dir: 'apps/next-baseline',
    dataFile: 'lib/data.ts',
    versionPkg: 'next',
    port: 4414,
    ...nextStart,
    routes: { home: '/', products: '/products?page=3', dashboard: '/dashboard/3', api: '/api/products?page=3' },
    label: { en: 'Next.js · baseline', pt: 'Next.js · baseline' },
    notes: {
      en: ['Every route rendered on every request: <code>dynamic = "force-dynamic"</code>, Cache Components off', 'App Router server components', 'Route handler for the API'],
      pt: ['Toda rota renderizada a cada request: <code>dynamic = "force-dynamic"</code>, Cache Components desligado', 'Server components do App Router', 'Route handler para a API'],
    },
  },
}

export const COLORS = {
  light: { 1: '#257de0', 2: '#f47230', 3: '#00b894', 4: '#f2a600' },
  dark: { 1: '#338ced', 2: '#e76624', 3: '#00a888', 4: '#d28e05' },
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
  // Mantém a ordem canônica (slot de cor) para as barras saírem iguais em todo relatório.
  return ids.filter((id) => out.includes(id))
}

export function resolveRoutes(input) {
  const ids = Object.keys(ROUTES)
  if (!input || input.trim() === 'all') return ids
  const out = input.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  for (const r of out) if (!ids.includes(r)) throw new Error(`Rota desconhecida "${r}". Use: ${ids.join(', ')}.`)
  return ids.filter((id) => out.includes(id))
}
