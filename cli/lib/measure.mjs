// Teste de carga (autocannon), latência sem carga e medição de payload.
import autocannon from 'autocannon'
import { gzipSync } from 'node:zlib'
import { COOKIE } from '../targets.mjs'

const headers = { cookie: COOKIE }

function cannon(url, { duration, connections, timeout }) {
  return new Promise((res, rej) => {
    const inst = autocannon({ url, connections, duration, pipelining: 1, timeout, headers }, (err, r) => (err ? rej(err) : res(r)))
    inst.on('error', () => {})
  })
}

/** Aquece e depois mede uma rota sob carga, amostrando CPU e memória do servidor. */
export async function loadTest(base, path, sample, opts) {
  const url = base + path
  if (opts.warmup > 0) await cannon(url, { ...opts, duration: opts.warmup })
  const before = await sample()
  let peak = before?.rssMB ?? 0
  const rss = []
  let pending, sampleError
  const timer = setInterval(() => {
    // Nunca enfileira coletas se o sistema demorar mais de 250 ms para responder.
    if (pending || sampleError) return
    pending = sample()
      .then((s) => {
        if (!s) return
        peak = Math.max(peak, s.rssMB)
        rss.push(s.rssMB)
      })
      .catch((error) => { sampleError = error })
      .finally(() => { pending = null })
  }, 250)
  const t0 = performance.now()
  let r, wall
  try {
    r = await cannon(url, opts)
    wall = (performance.now() - t0) / 1000
  } finally {
    clearInterval(timer)
    await pending
  }
  if (sampleError) throw sampleError
  const after = await sample()
  const cpuSec = after && before ? after.cpuSec - before.cpuSec : 0
  const ok = r['2xx']
  return {
    rps: r.requests.average,
    requests: r.requests.total,
    ok,
    non2xx: r.non2xx,
    errors: r.errors,
    timeouts: r.timeouts,
    latency: { avg: r.latency.average, p50: r.latency.p50, p75: r.latency.p75, p90: r.latency.p90, p99: r.latency.p99, max: r.latency.max },
    throughputMBs: r.throughput.average / 1024 / 1024,
    kbPerResponse: r.throughput.total / 1024 / Math.max(1, r.requests.total),
    cpuCores: cpuSec / wall,
    cpuMsPerReq: (cpuSec * 1000) / Math.max(1, ok),
    peakRssMB: peak,
    avgRssMB: rss.length ? rss.reduce((a, b) => a + b, 0) / rss.length : peak,
  }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** Um request por vez: tempo até o primeiro e até o último byte (medianas), após aquecimento. */
export async function serialLatency(base, path, n) {
  const ttfb = [], total = []
  for (let i = 0; i < n + 20; i++) {
    const t0 = performance.now()
    const r = await fetch(base + path, { headers })
    const t1 = performance.now()
    await r.arrayBuffer()
    const t2 = performance.now()
    if (i >= 20) { ttfb.push(t1 - t0); total.push(t2 - t0) }
  }
  return { ttfbMs: median(ttfb), totalMs: median(total) }
}

/** Bytes de uma resposta e o JS que o navegador baixa para uma página HTML (gzip). */
export async function payload(base, path, { scripts = false } = {}) {
  const res = await fetch(base + path, { headers })
  const body = Buffer.from(await res.arrayBuffer())
  const out = { kb: body.length / 1024, gzKB: gzipSync(body).length / 1024 }
  if (scripts) {
    const html = body.toString('utf8')
    const srcs = new Set()
    for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) srcs.add(m[1])
    for (const m of html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)) srcs.add(m[1])
    for (const m of html.matchAll(/<link[^>]*href="([^"]+)"[^>]*rel="modulepreload"/g)) srcs.add(m[1])
    for (const m of html.matchAll(/import\(["']([^"']+\.js)["']\)/g)) srcs.add(m[1])
    let gz = 0, raw = 0
    for (const s of srcs) {
      const b = Buffer.from(await (await fetch(new URL(s, base))).arrayBuffer())
      raw += b.length
      gz += gzipSync(b).length
    }
    out.clientJsKB = raw / 1024
    out.clientJsGzKB = gz / 1024
    out.scripts = srcs.size
  }
  return out
}
