// Agrega as execuções brutas e grava report.html + summary.md.
import { ROUTES } from '../targets.mjs'
export { writeReport } from './html.mjs'

// O autocannon já inclui os timeouts em errors.
export const failureCount = (result) => result.errors + result.non2xx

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
        timeouts: rr.reduce((s, x) => s + x.timeouts, 0),
        failed: rr.reduce((s, x) => s + failureCount(x), 0),
      }
    }
    agg[id] = a
  }
  return agg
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
  const f = (v, d = 0) => (v == null ? '-' : v.toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: d }))
  const lines = []
  lines.push(`# TanStack Start vs Next.js - ${m.date.slice(0, 10)}`)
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
      lines.push(`| ${id} | ${f(a.rps)} | ${a.rps === best ? t.best : `${f(a.rps / best, 2)}×`} | ${f(a.p50)} | ${f(a.p90)} | ${f(a.p99)} | ${f(a.max)} | ${f(a.cpuMsPerReq, 3)} | ${f(a.peakRssMB)} | ${f(a.kbPerResponse, 1)} | ${a.failed} |`)
    }
    lines.push('')
  }
  lines.push(`## ${t.foot}`)
  lines.push('')
  const hasSerial = m.serial > 0
  lines.push(`| ${t.target} | ${t.version} | ${t.cold} | ${t.idle} | ${t.deploy} | ${t.files} | ${t.js}${hasSerial ? ` | ${m.routes.map((r) => t.serial(r)).join(' | ')}` : ''} |`)
  lines.push(`|---|---|---:|---:|---:|---:|---:${hasSerial ? '|---:'.repeat(m.routes.length) : ''}|`)
  for (const id of m.targets) {
    const a = agg[id]
    const serial = hasSerial ? ` | ${m.routes.map((r) => (a.serial?.[r] ? `${f(a.serial[r].ttfbMs, 2)} / ${f(a.serial[r].totalMs, 2)}` : '-')).join(' | ')}` : ''
    lines.push(`| ${id} | ${raw.versions[id]} | ${f(a.coldStartMs)} | ${f(a.idleRssMB)} | ${f(a.deployMB, 1)} | ${f(a.deployFiles)} | ${f(a.clientJsGzKB)}${serial} |`)
  }
  lines.push('')
  return lines.join('\n')
}
