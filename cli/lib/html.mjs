// O HTML e o PNG usam a mesma folha, sem JavaScript nem recursos externos.
import { readFileSync, writeFileSync } from 'node:fs'
import { ROUTES, TARGETS } from '../targets.mjs'

const frameworks = { tanstack: 'TanStack Start', next: 'Next.js' }
const names = { tanstack: 'TanStack', next: 'Next.js' }
const metrics = ['p50', 'p99', 'cpuMsPerReq', 'peakRssMB']
const labels = {
  pt: {
    locale: 'pt-BR',
    title: 'Teste de carga',
    optimized: 'Otimizado',
    baseline: 'Sem cache',
    connections: (n) => (n === 1 ? '1 conexão' : `${n} conexões`),
    rounds: (n) => (n === 1 ? '1 rodada' : `${n} rodadas`),
    perRoute: 'por rota',
    perQuery: 'por consulta',
    warmup: 'de aquecimento',
    legend:
      'As barras comparam req/s dentro de cada rota. O <b>negrito</b> indica o melhor valor de cada coluna. RSS é o pico de memória.',
    winner: (name, n) => `O ${name} liderou em req/s ${n === 1 ? 'nesta rota' : `nas ${n} rotas`}.`,
    uncached: 'No dashboard, ambos tiveram maior vazão sem cache.',
    error: (n) => (n === 1 ? 'erro' : 'erros'),
    failure: (count, name, variant) => `<b>${count}</b> no ${name} ${variant.toLowerCase()}.`,
    missing: 'Sem medições para esta rota.',
  },
  en: {
    locale: 'en-US',
    title: 'Load test',
    optimized: 'Optimized',
    baseline: 'Uncached',
    connections: (n) => (n === 1 ? '1 connection' : `${n} connections`),
    rounds: (n) => (n === 1 ? '1 round' : `${n} rounds`),
    perRoute: 'per route',
    perQuery: 'per query',
    warmup: 'warm-up',
    legend:
      'Bars compare req/s within each route. <b>Bold</b> marks the best value in each column. RSS is peak memory usage.',
    winner: (name, n) => `${name} led in req/s ${n === 1 ? 'on this route' : `across all ${n} routes`}.`,
    uncached: 'Both frameworks served more dashboard requests per second without caching.',
    error: (n) => (n === 1 ? 'error' : 'errors'),
    failure: (count, name, variant) => `<b>${count}</b> on ${name} (${variant.toLowerCase()}).`,
    missing: 'No measurements for this route.',
  },
}

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

// Só anuncia uma liderança comum quando todas as rotas têm dados e um vencedor claro.
function headline(routes, meta, t) {
  const winners = new Set()
  for (const { rows, max } of routes) {
    const leaders = rows.filter((r) => r.rps === max)
    if (max <= 0 || rows.length !== meta.targets.length || leaders.length !== 1) return ''
    winners.add(leaders[0].framework)
  }
  if (winners.size !== 1 || new Set(meta.targets.map((id) => TARGETS[id].framework)).size < 2) return ''
  const [leader] = winners
  const name = names[leader]
  const dashboard = routes.find(({ id }) => id === 'dashboard')
  const fasterUncached =
    dashboard &&
    Object.keys(frameworks).every((framework) => {
      const pair = dashboard.rows.filter((r) => r.framework === framework)
      return (
        pair.find((r) => r.variant === 'baseline')?.rps > pair.find((r) => r.variant === 'optimized')?.rps
      )
    })
  return `<p class="lead"><strong>${t.winner(name, routes.length)}</strong>${fasterUncached ? ` ${t.uncached}` : ''}</p>`
}

function routeTable({ id, rows, max }, lang, t, fmt) {
  const route = ROUTES[id][lang]
  const title = id === 'home' ? route.label : route.tiny
  if (!rows.length) return `<p class="note">${title} · ${t.missing}</p>`
  const best = Object.fromEntries(metrics.map((key) => [key, Math.min(...rows.map((row) => row[key]))]))
  const groups = Object.groupBy(rows, (row) => row.variant)
  const bodies = Object.entries(groups).map(([variant, group]) => {
    const lines = group.map((row, index) => {
      const width = max > 0 ? (100 * row.rps) / max : 0
      const cells = metrics.map((key) => {
        const hit = row[key] === best[key]
        return `<td${hit ? ' class="hit"' : ''}>${fmt(row[key], key === 'cpuMsPerReq' ? 3 : 0)}</td>`
      })
      return `<tr class="${row.framework}${max > 0 && row.rps === max ? ' best' : ''}">
        ${index === 0 ? `<th rowspan="${group.length}" scope="rowgroup">${t[variant]}</th>` : ''}
        <th scope="row">${names[row.framework]}<span class="mobile">${t[variant]}</span></th>
        <td><div class="measure"><div class="track" aria-hidden="true"><span style="--val:${width.toFixed(3)}%"></span></div><span class="number">${fmt(row.rps)}</span></div></td>
        ${cells.join('')}
      </tr>`
    })
    return `<tbody>\n${lines.join('\n')}\n</tbody>`
  })
  const notes = rows
    .filter((r) => r.failed > 0)
    .map((r) => {
      const timeouts = `${fmt(r.timeouts)} timeout${r.timeouts === 1 ? '' : 's'}`
      let count = `${fmt(r.failed)} ${t.error(r.failed)}`
      if (r.failed === r.timeouts) count = timeouts
      else if (r.timeouts) count += ` (${timeouts})`
      return `<p class="note">${t.failure(count, names[r.framework], t[r.variant])}</p>`
    })
  return `<section>
  <table aria-label="${route.label}">
    <colgroup><col class="variant"><col class="framework"><col class="rate"><col class="p50"><col class="p99"><col class="cpu"><col class="rss"></colgroup>
    <thead><tr>
      <th colspan="2">${title}</th>
      <th scope="col">req/s ↑</th>
      <th scope="col">p50 <small>ms</small></th>
      <th scope="col">p99 <small>ms</small></th>
      <th scope="col">CPU <small>ms/req</small></th>
      <th scope="col">RSS <small>MB</small></th>
    </tr></thead>
    ${bodies.join('\n')}
  </table>
  ${notes.join('\n')}
</section>`
}

export function writeReport(raw, agg, htmlPath, lang = 'pt') {
  const { meta, versions } = raw
  const t = labels[lang]
  const fmt = (n, d = 0) =>
    Number.isFinite(n)
      ? n.toLocaleString(t.locale, { minimumFractionDigits: d, maximumFractionDigits: d })
      : '-'
  const targets = meta.targets.map((id) => ({ id, ...TARGETS[id] }))
  const title = [...new Set(targets.map((t) => frameworks[t.framework]))]
  const builds = [...new Set(targets.map((t) => `${frameworks[t.framework]} ${escapeHtml(versions[t.id])}`))]
  const routes = meta.routes.map((id) => {
    const rows = targets
      .filter((t) => agg[t.id].routes[id])
      .map((t) => ({
        framework: t.framework,
        variant: t.variant,
        ...agg[t.id].routes[id],
      }))
    return { id, rows, max: Math.max(0, ...rows.map((r) => r.rps)) }
  })
  const date = new Date(meta.date)
  const day = date.toLocaleDateString(t.locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const css = readFileSync(new URL('../report.css', import.meta.url), 'utf8')
  const html = `<!doctype html>
<html lang="${t.locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title.join(' vs ')} · ${t.title}</title>
  <style>
${css}</style>
</head>
<body>
<main>
  <header>
    <div class="top"><span>${t.title}</span><time datetime="${date.toISOString().slice(0, 10)}">${day}</time></div>
    <h1>${title.join(' <i>vs</i> ')}</h1>
    <div class="metadata">
      <span>${escapeHtml(meta.cpu)}</span><span>${t.connections(Number(meta.connections))}</span>
      <span>${Number(meta.duration)} s ${t.perRoute}</span><span>${t.rounds(Number(meta.rounds))}</span>
      <span class="wide">${Number(meta.dbLatency)} ms ${t.perQuery}</span>
    </div>
    ${headline(routes, meta, t)}
  </header>
  ${routes.map((route) => routeTable(route, lang, t, fmt)).join('\n')}
  <footer class="foot">
    <p>${t.legend}</p>
    <p>${builds.join(' · ')} · Node.js ${escapeHtml(meta.node.replace(/^v/, ''))} · ${Number(meta.warmup)} s ${t.warmup}</p>
  </footer>
</main>
</body>
</html>\n`
  writeFileSync(htmlPath, html.replace(/^[ \t]+\n/gm, ''))
}
