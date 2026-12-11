// Instala, compila e sobe os apps de cada alvo.
import { spawn } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, openSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { sample } from './proc.mjs'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function run(cmd, args, opts) {
  return new Promise((res, rej) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (out += d))
    child.on('error', rej)
    child.on('close', (code) => (code === 0 ? res(out) : rej(new Error(`${cmd} ${args.join(' ')} falhou (código ${code}) em ${opts.cwd}\n${out.slice(-3000)}`))))
  })
}

export const isBuilt = (root, t) => existsSync(join(root, t.dir, ...t.args[0].split('/')))

/** Copia shared/data.ts, instala dependências se preciso, compila e completa a saída standalone do Next. */
export async function build(root, id, t, { dbLatency, log }) {
  const dir = join(root, t.dir)
  copyFileSync(join(root, 'shared/data.ts'), join(dir, t.dataFile))
  if (!existsSync(join(dir, 'node_modules'))) {
    log(`  ${id}: pnpm install`)
    await run('pnpm', ['install', '--frozen-lockfile'], { cwd: dir })
  }
  log(`  ${id}: build`)
  const t0 = performance.now()
  if (t.framework === 'next') rmSync(join(dir, '.next'), { recursive: true, force: true })
  else rmSync(join(dir, '.output'), { recursive: true, force: true })
  await run('pnpm', ['build'], { cwd: dir, env: { ...process.env, DB_LATENCY_MS: String(dbLatency), NEXT_TELEMETRY_DISABLED: '1' } })
  if (t.framework === 'next') {
    // `output: "standalone"` precisa dos assets estáticos (e de public/) copiados ao lado do server.js.
    cpSync(join(dir, '.next/static'), join(dir, '.next/standalone/.next/static'), { recursive: true })
    if (existsSync(join(dir, 'public'))) cpSync(join(dir, 'public'), join(dir, '.next/standalone/public'), { recursive: true })
  }
  return (performance.now() - t0) / 1000
}

export function version(root, t) {
  try {
    const p = resolve(root, t.dir, 'node_modules', t.versionPkg, 'package.json')
    return JSON.parse(readFileSync(p, 'utf8')).version
  } catch {
    return '?'
  }
}

export function dirStats(dir) {
  let bytes = 0, files = 0
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile()) { bytes += statSync(p).size; files++ }
    }
  }
  if (existsSync(dir)) walk(dir)
  return { mb: bytes / 1024 / 1024, files }
}

/** Sobe um servidor de produção e espera o primeiro 200. Retorna { child, coldStartMs, idleRssMB, stop }. */
export async function start(root, t, { dbLatency, logFile }) {
  const fd = openSync(logFile, 'a')
  const t0 = performance.now()
  const child = spawn(t.cmd, t.args, {
    cwd: join(root, t.dir),
    env: { ...process.env, NODE_ENV: 'production', PORT: String(t.port), [t.hostEnv]: '127.0.0.1', DB_LATENCY_MS: String(dbLatency), NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', fd, fd],
  })
  let exited = null
  child.on('exit', (code) => (exited = code))
  const base = `http://127.0.0.1:${t.port}`
  for (;;) {
    if (exited !== null) throw new Error(`o servidor de ${t.dir} saiu com código ${exited}; veja ${logFile}`)
    if (performance.now() - t0 > 30000) { child.kill('SIGKILL'); throw new Error(`o servidor de ${t.dir} não respondeu em 30 s; veja ${logFile}`) }
    try {
      const r = await fetch(base + t.routes.home)
      await r.arrayBuffer()
      if (r.status === 200) break
    } catch {}
    await sleep(5)
  }
  const coldStartMs = performance.now() - t0
  await sleep(1500)
  const idle = sample(child.pid)
  const stop = async () => {
    child.kill('SIGTERM')
    for (let i = 0; i < 40 && exited === null; i++) await sleep(100)
    if (exited === null) child.kill('SIGKILL')
    await sleep(300)
  }
  return { child, base, coldStartMs, idleRssMB: idle?.rssMB ?? 0, stop }
}
