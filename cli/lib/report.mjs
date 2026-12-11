// Agrega as execuções brutas e grava report.html + summary.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { COLORS, ROUTES, TARGETS } from '../targets.mjs'

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export function aggregate(raw) {
  const agg = {}
  for (const id of raw.meta.targets) {
    const runs = raw.runs.filter((r) => r.target === id)
    const a = {
      coldStartMs: mean(runs.map((r) => r.coldStartMs)),
      idleRssMB: mean(runs.map((r) => r.idleRssMB)),
      ...raw.static[id],
      routes: {},
    }
    for (const route of raw.meta.routes) {
      const rr = runs.map((r) => r.routes[route]).filter(Boolean)
      if (!rr.length) continue
      a.routes[route] = {
        rps: mean(rr.map((x) => x.rps)),
        avg: mean(rr.map((x) => x.latency.avg)),
        p50: mean(rr.map((x) => x.latency.p50)),
        p75: mean(rr.map((x) => x.latency.p75)),
        p90: mean(rr.map((x) => x.latency.p90)),
        p99: mean(rr.map((x) => x.latency.p99)),
        max: Math.max(...rr.map((x) => x.latency.max)),
        cpuCores: mean(rr.map((x) => x.cpuCores)),
        cpuMsPerReq: mean(rr.map((x) => x.cpuMsPerReq)),
        peakRssMB: mean(rr.map((x) => x.peakRssMB)),
        kbPerResponse: mean(rr.map((x) => x.kbPerResponse)),
        throughputMBs: mean(rr.map((x) => x.throughputMBs)),
        failed: rr.reduce((s, x) => s + x.errors + x.timeouts + x.non2xx, 0),
      }
    }
    agg[id] = a
  }
  return agg
}

const METHOD = {
  en: (m) => [
    `Each target is a small app with the same four logical routes, the same CSS and the same data module (<code>shared/data.ts</code>): 5,000 products, 200 per page, and a simulated database that waits <b>${m.dbLatency} ms</b> per query.`,
    `Production builds served by one Node process each: <code>node .next/standalone/server.js</code> (Next.js) and <code>node .output/server/index.mjs</code> (TanStack Start on Nitro). No compression in the app server (that belongs to the proxy/CDN). Every request carries the cookie <code>user=ana; cart=4</code>.`,
    `Load: autocannon, ${m.connections} connections, ${m.warmup}s warm-up discarded (caches are hot), then ${m.duration}s measured per route; ${m.rounds} round(s), target order rotated each round; numbers are the mean, errors are summed.`,
    `CPU is the server process tree's own CPU time divided by successful responses; more than 1 core is possible because V8 runs GC and compilation on helper threads. Memory is RSS sampled every 250 ms; routes run back to back in the same process.`,
    `Unloaded latency: ${m.serial} sequential requests per route after 20 warm-ups; time to first byte and to the last byte, median.`,
    `Caveats: the load generator runs on the same machine as the server, so absolute numbers are lower than on a dedicated box and above ~30k req/s autocannon (one thread) becomes the bottleneck. In production, static and cacheable pages usually sit on a CDN and never reach Node. This is a synthetic app, not yours.`,
  ],
  pt: (m) => [
    `Cada alvo é um app pequeno com as mesmas quatro rotas lógicas, o mesmo CSS e o mesmo módulo de dados (<code>shared/data.ts</code>): 5.000 produtos, 200 por página, e um banco simulado que espera <b>${m.dbLatency} ms</b> por consulta.`,
    `Builds de produção, um processo Node para cada: <code>node .next/standalone/server.js</code> (Next.js) e <code>node .output/server/index.mjs</code> (TanStack Start no Nitro). Sem compressão no servidor do app (isso fica no proxy/CDN). Todo request leva o cookie <code>user=ana; cart=4</code>.`,
    `Carga: autocannon, ${m.connections} conexões, ${m.warmup}s de aquecimento descartados (caches quentes) e depois ${m.duration}s medidos por rota; ${m.rounds} rodada(s), ordem dos alvos alternada a cada rodada; os números são a média, os erros são somados.`,
    `CPU é o tempo de CPU da árvore de processos do servidor dividido pelas respostas bem-sucedidas; passar de 1 núcleo é possível porque o V8 roda GC e compilação em threads auxiliares. Memória é o RSS amostrado a cada 250 ms; as rotas rodam em sequência no mesmo processo.`,
    `Latência sem carga: ${m.serial} requests sequenciais por rota após 20 de aquecimento; tempo até o primeiro e até o último byte, mediana.`,
    `Ressalvas: o gerador de carga roda na mesma máquina que o servidor, então os números absolutos ficam abaixo dos de uma máquina dedicada e, acima de ~30 mil req/s, o autocannon (uma thread) vira o gargalo. Em produção, páginas estáticas e cacheáveis normalmente ficam numa CDN e nem chegam no Node. É um app sintético, não o seu.`,
  ],
}

export function writeReport(raw, agg, htmlPath, lang) {
  const tpl = readFileSync(fileURLToPath(new URL('../report-template.html', import.meta.url)), 'utf8')
  const data = {
    lang,
    meta: raw.meta,
    targets: raw.meta.targets.map((id) => {
      const t = TARGETS[id]
      return {
        id,
        label: t.label[lang],
        color: COLORS.light[t.slot],
        colorDark: COLORS.dark[t.slot],
        versionLabel: `${t.framework === 'next' ? 'Next.js' : 'TanStack Start'} ${raw.versions[id]}`,
        notes: t.notes[lang],
      }
    }),
    routes: raw.meta.routes.map((id) => ({ id, ...ROUTES[id][lang] })),
    agg,
    method: METHOD[lang](raw.meta),
  }
  writeFileSync(htmlPath, tpl.replace('/*__DATA__*/null', JSON.stringify(data).replace(/</g, '\\u003c')))
}

const MD = {
  en: { cores: 'cores', conn: 'connections', run: 's/run', warm: 's warm-up', rounds: 'round(s)', db: 'DB latency', target: 'target', vsBest: 'vs best', best: 'best', cpu: 'CPU-ms/req', peak: 'peak RSS MB', kb: 'KB/resp', errors: 'errors', foot: 'Footprint', version: 'version', cold: 'cold start ms', idle: 'idle RSS MB', deploy: 'deploy MB', files: 'deploy files', js: 'client JS gz KB', serial: (r) => `${r} TTFB / total ms` },
  pt: { cores: 'núcleos', conn: 'conexões', run: 's/execução', warm: 's de aquecimento', rounds: 'rodada(s)', db: 'latência do banco', target: 'alvo', vsBest: 'vs melhor', best: 'melhor', cpu: 'CPU-ms/req', peak: 'pico RSS MB', kb: 'KB/resp', errors: 'erros', foot: 'Footprint', version: 'versão', cold: 'cold start ms', idle: 'RSS ocioso MB', deploy: 'deploy MB', files: 'arquivos no deploy', js: 'JS cliente gz KB', serial: (r) => `${r} TTFB / total ms` },
}

/** Resumo em Markdown, também impresso no terminal. */
export function summaryMarkdown(raw, agg, lang = 'pt') {
  const m = raw.meta
  const t = MD[lang]
  const loc = lang === 'pt' ? 'pt-BR' : 'en-US'
  const f = (v, d = 0) => (v == null ? '—' : v.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d }))
  const lines = []
  lines.push(`# TanStack Start vs Next.js — ${m.date.slice(0, 10)}`)
  lines.push('')
  lines.push(`${m.cpu} (${m.cores} ${t.cores}, ${f(m.memGB)} GB) · ${m.platform} · Node ${m.node} · ${m.connections} ${t.conn} · ${m.duration}${t.run} + ${m.warmup}${t.warm} · ${m.rounds} ${t.rounds} · ${t.db} ${m.dbLatency} ms`)
  lines.push('')
  for (const r of m.routes) {
    const rows = m.targets.map((id) => ({ id, a: agg[id].routes[r] })).filter((x) => x.a)
    const best = Math.max(...rows.map((x) => x.a.rps))
    lines.push(`## ${ROUTES[r][lang].label} (\`${r}\`)`)
    lines.push('')
    lines.push(`| ${t.target} | req/s | ${t.vsBest} | p50 ms | p90 ms | p99 ms | max ms | ${t.cpu} | ${t.peak} | ${t.kb} | ${t.errors} |`)
    lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
    for (const { id, a } of rows) {
      lines.push(`| ${id} | ${f(a.rps)} | ${a.rps === best ? t.best : f(a.rps / best, 2) + '×'} | ${f(a.p50)} | ${f(a.p90)} | ${f(a.p99)} | ${f(a.max)} | ${f(a.cpuMsPerReq, 3)} | ${f(a.peakRssMB)} | ${f(a.kbPerResponse, 1)} | ${a.failed} |`)
    }
    lines.push('')
  }
  lines.push(`## ${t.foot}`)
  lines.push('')
  const hasSerial = m.serial > 0
  lines.push(`| ${t.target} | ${t.version} | ${t.cold} | ${t.idle} | ${t.deploy} | ${t.files} | ${t.js}${hasSerial ? ' | ' + m.routes.map((r) => t.serial(r)).join(' | ') : ''} |`)
  lines.push(`|---|---|---:|---:|---:|---:|---:${hasSerial ? '|---:'.repeat(m.routes.length) : ''}|`)
  for (const id of m.targets) {
    const a = agg[id]
    const serial = hasSerial ? ' | ' + m.routes.map((r) => (a.serial?.[r] ? `${f(a.serial[r].ttfbMs, 2)} / ${f(a.serial[r].totalMs, 2)}` : '—')).join(' | ') : ''
    lines.push(`| ${id} | ${raw.versions[id]} | ${f(a.coldStartMs)} | ${f(a.idleRssMB)} | ${f(a.deployMB, 1)} | ${f(a.deployFiles)} | ${f(a.clientJsGzKB)}${serial} |`)
  }
  lines.push('')
  return lines.join('\n')
}
