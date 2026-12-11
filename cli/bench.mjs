#!/usr/bin/env node
// CLI de benchmark TanStack Start vs Next.js. Rode `node cli/bench.mjs --help`.
import { parseArgs } from 'node:util'
import { createInterface } from 'node:readline/promises'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, totalmem, platform, release } from 'node:os'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROUTES, TARGETS, resolveRoutes, resolveTargets } from './targets.mjs'
import { build, dirStats, isBuilt, sleep, start, version } from './lib/apps.mjs'
import { loadTest, payload, serialLatency } from './lib/measure.mjs'
import { aggregate, failureCount, summaryMarkdown, writeReport } from './lib/report.mjs'
import { renderPng } from './lib/png.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HELP = `
Uso: node cli/bench.mjs [comando] [opções]

Comandos:
  run            compila o que faltar, roda a carga, grava resultados + relatório + PNG (padrão)
  build          só (re)compila os alvos escolhidos
  report <dir>   regera report.html / report.png / summary.md a partir de <dir>/results.json
  list           lista alvos e rotas

Alvos (escolha pelo menos dois; ids, apelidos ou números, separados por vírgula, ou "all"):
${Object.entries(TARGETS).map(([id, t], i) => `  ${i + 1}. ${id.padEnd(20)} ${t.aliases.join(', ').padEnd(26)} ${t.label.pt}`).join('\n')}

Rotas (separadas por vírgula, padrão todas): ${Object.keys(ROUTES).join(', ')}

Opções:
  -t, --targets <lista>     alvos a comparar (seletor interativo se omitido num terminal)
  -r, --routes <lista>      rotas a testar                                   [todas]
  -d, --duration <s>        segundos medidos por rota                        [20]
  -w, --warmup <s>          segundos de aquecimento por rota (descartados)   [5]
  -c, --connections <n>     conexões simultâneas                             [100]
  -n, --rounds <n>          rodadas; a ordem dos alvos alterna a cada rodada [2]
      --timeout <s>         timeout por request                              [10]
      --db-latency <ms>     latência simulada do banco por consulta          [10]
      --serial <n>          requests sequenciais sem carga por rota (0 = off)[60]
      --build               recompila os alvos mesmo se já houver build
      --no-png              não gera o PNG
      --lang <pt|en>        idioma do relatório                              [pt]
  -o, --out <dir>           pasta de saída              [results/<timestamp>]
  -h, --help

Exemplos:
  node cli/bench.mjs -t all
  node cli/bench.mjs -t "to,no"                       # otimizado vs otimizado
  node cli/bench.mjs -t "tanstack-baseline,next-baseline" -r "products,dashboard" -d 30
  node cli/bench.mjs -t "1,2,3" --lang en --db-latency 0
`

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    targets: { type: 'string', short: 't' },
    routes: { type: 'string', short: 'r' },
    duration: { type: 'string', short: 'd', default: '20' },
    warmup: { type: 'string', short: 'w', default: '5' },
    connections: { type: 'string', short: 'c', default: '100' },
    rounds: { type: 'string', short: 'n', default: '2' },
    timeout: { type: 'string', default: '10' },
    'db-latency': { type: 'string', default: '10' },
    serial: { type: 'string', default: '60' },
    build: { type: 'boolean', default: false },
    'no-png': { type: 'boolean', default: false },
    lang: { type: 'string', default: 'pt' },
    out: { type: 'string', short: 'o' },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

const log = (...a) => console.log(...a)
const die = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1) }
const num = (k, min = 0) => {
  const v = Number(opt[k])
  if (!Number.isFinite(v) || v < min) die(`--${k} precisa ser um número ≥ ${min}`)
  return v
}

async function pickTargets() {
  if (opt.targets) return resolveTargets(opt.targets)
  if (!process.stdin.isTTY) return resolveTargets('all')
  const ids = Object.keys(TARGETS)
  log('\nQuais alvos você quer comparar? (escolha pelo menos dois)\n')
  for (const [i, id] of ids.entries()) log(`  ${i + 1}) ${TARGETS[id].label.pt.padEnd(30)} ${id}`)
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    for (;;) {
      const a = (await rl.question('\nNúmeros, ids ou apelidos, separados por vírgula [all]: ')).trim()
      try {
        const sel = resolveTargets(a || 'all')
        if (sel.length >= 2) return sel
        log('Escolha pelo menos dois alvos.')
      } catch (e) {
        log(e.message)
      }
    }
  } finally {
    rl.close()
  }
}

function machine() {
  const cpu = cpus()[0]?.model?.trim() ?? 'unknown CPU'
  let react = '?'
  try { react = JSON.parse(readFileSync(join(ROOT, 'apps/tanstack-baseline/node_modules/react/package.json'), 'utf8')).version } catch {}
  let os = `${platform() === 'win32' ? 'Windows' : platform()} ${release()}`
  if (platform() === 'darwin') try { os = `macOS ${execFileSync('sw_vers', ['-productVersion']).toString().trim()}` } catch {}
  return { cpu, cores: cpus().length, memGB: totalmem() / 1024 ** 3, node: process.version, platform: os, react }
}

async function outputs(raw, outDir, lang, png) {
  const agg = aggregate(raw)
  writeReport(raw, agg, join(outDir, 'report.html'), lang)
  const md = summaryMarkdown(raw, agg, lang)
  writeFileSync(join(outDir, 'summary.md'), md)
  log(`\n${md}`)
  if (png) {
    const r = await renderPng(join(outDir, 'report.html'), join(outDir, 'report.png'))
    if (r.skipped) log(`PNG não gerado: ${r.skipped}`)
    else log(`PNG: ${join(outDir, 'report.png')} (${r.width}×${r.height})`)
  }
  log(`HTML: ${join(outDir, 'report.html')}\nJSON: ${join(outDir, 'results.json')}\nMarkdown: ${join(outDir, 'summary.md')}`)
}

async function main() {
  const cmd = positionals[0] ?? 'run'
  if (opt.help) return log(HELP)
  if (!['en', 'pt'].includes(opt.lang)) die('--lang precisa ser pt ou en')

  if (cmd === 'list') {
    log('\nAlvos:')
    for (const [id, t] of Object.entries(TARGETS)) log(`  ${id.padEnd(20)} ${t.aliases.join(', ').padEnd(26)} ${isBuilt(ROOT, t) ? 'compilado    ' : 'não compilado'}  ${t.label.pt}`)
    log('\nRotas:')
    for (const [id, r] of Object.entries(ROUTES)) log(`  ${id.padEnd(10)} ${r.pt.label} · ${r.pt.note}`)
    log('\nCaminhos por alvo:')
    for (const [id, t] of Object.entries(TARGETS)) log(`  ${id.padEnd(20)} ${Object.values(t.routes).join('  ')}`)
    return
  }

  if (cmd === 'report') {
    const dir = positionals[1] ? resolve(positionals[1]) : die('uso: bench report <pasta-de-resultados>')
    const raw = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'))
    return outputs(raw, dir, opt.lang, !opt['no-png'])
  }

  if (cmd !== 'run' && cmd !== 'build') die(`comando desconhecido "${cmd}"\n${HELP}`)

  const targets = await pickTargets().catch((e) => die(e.message))
  if (cmd === 'run' && targets.length < 2) die('escolha pelo menos dois alvos para comparar (ex.: -t "to,no")')
  const routes = (() => { try { return resolveRoutes(opt.routes) } catch (e) { die(e.message) } })()
  const dbLatency = num('db-latency')

  // ---- build ----
  const toBuild = cmd === 'build' || opt.build ? targets : targets.filter((id) => !isBuilt(ROOT, TARGETS[id]))
  if (toBuild.length) {
    log(`\nCompilando ${toBuild.join(', ')} …`)
    for (const id of toBuild) {
      const s = await build(ROOT, id, TARGETS[id], { dbLatency, log }).catch((e) => die(e.message))
      log(`  ${id}: compilado em ${s.toFixed(1)}s`)
    }
  }
  if (cmd === 'build') return

  const settings = {
    duration: num('duration', 1),
    warmup: num('warmup'),
    connections: num('connections', 1),
    rounds: num('rounds', 1),
    timeout: num('timeout', 1),
    serial: num('serial'),
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const outDir = resolve(opt.out ?? join(ROOT, 'results', stamp))
  mkdirSync(join(outDir, 'logs'), { recursive: true })

  const raw = {
    meta: { date: new Date().toISOString(), ...machine(), ...settings, dbLatency, targets, routes, lang: opt.lang },
    versions: Object.fromEntries(targets.map((id) => [id, version(ROOT, TARGETS[id])])),
    static: {},
    runs: [],
  }
  const perRun = routes.length * (settings.warmup + settings.duration + 1) + 3
  log(`\nComparando ${targets.join(' vs ')} nas rotas ${routes.join(', ')}`)
  log(`${settings.connections} conexões, ${settings.duration}s + ${settings.warmup}s de aquecimento por rota, ${settings.rounds} rodada(s), latência do banco ${dbLatency} ms`)
  log(`Tempo estimado: ~${Math.ceil((perRun * targets.length * settings.rounds) / 60)} min\nResultados: ${outDir}\n`)

  const loadOpts = { duration: settings.duration, warmup: settings.warmup, connections: settings.connections, timeout: settings.timeout }
  for (let round = 0; round < settings.rounds; round++) {
    const order = targets.map((_, i) => targets[(i + round) % targets.length])
    for (const id of order) {
      const t = TARGETS[id]
      const srv = await start(ROOT, t, { dbLatency, logFile: join(outDir, 'logs', `${id}.log`) }).catch((e) => die(e.message))
      log(`[rodada ${round + 1}/${settings.rounds}] ${t.label.pt}: cold start ${srv.coldStartMs.toFixed(0)} ms, ocioso ${srv.idleRssMB.toFixed(0)} MB`)
      try {
        if (round === 0) {
          // Medições feitas uma vez: latência sem carga e tamanhos de payload.
          const st = { ...dirStats(join(ROOT, t.dir, t.deployDir)), html: {}, serial: {} }
          st.deployMB = st.mb; st.deployFiles = st.files; delete st.mb; delete st.files
          for (const r of routes) {
            const p = await payload(srv.base, t.routes[r], { scripts: r === 'dashboard' })
            st.html[r] = p.kb
            if (r === 'dashboard') Object.assign(st, { clientJsKB: p.clientJsKB, clientJsGzKB: p.clientJsGzKB, scripts: p.scripts })
            if (settings.serial > 0) st.serial[r] = await serialLatency(srv.base, t.routes[r], settings.serial)
          }
          raw.static[id] = st
        }
        const run = { round, target: id, coldStartMs: srv.coldStartMs, idleRssMB: srv.idleRssMB, routes: {} }
        for (const r of routes) {
          const res = await loadTest(srv.base, t.routes[r], srv.sample, loadOpts)
          run.routes[r] = res
          const fail = failureCount(res)
          log(`   ${r.padEnd(10)} ${res.rps.toFixed(0).padStart(7)} req/s   p50 ${String(res.latency.p50).padStart(5)} ms   p99 ${String(res.latency.p99).padStart(6)} ms   ${res.cpuMsPerReq.toFixed(3)} CPU-ms/req   pico ${res.peakRssMB.toFixed(0)} MB${fail ? `   ⚠ ${fail} falharam` : ''}`)
          await sleep(1000)
        }
        raw.runs.push(run)
      } finally {
        await srv.stop()
      }
      writeFileSync(join(outDir, 'results.json'), JSON.stringify(raw, null, 2))
    }
  }
  await outputs(raw, outDir, opt.lang, !opt['no-png'])
}

main().catch((e) => die(e.stack ?? e.message))
