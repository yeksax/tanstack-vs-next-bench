// Amostragem de processo (tempo de CPU + RSS) de um servidor e de todos os processos filhos.
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const LINUX = process.platform === 'linux'
const CLK_TCK = 100

function tree(rootPid) {
  const out = execFileSync('ps', ['-A', '-o', 'pid=,ppid=']).toString()
  const kids = new Map()
  for (const line of out.trim().split('\n')) {
    const [pid, ppid] = line.trim().split(/\s+/).map(Number)
    if (!kids.has(ppid)) kids.set(ppid, [])
    kids.get(ppid).push(pid)
  }
  const pids = [rootPid]
  for (let i = 0; i < pids.length; i++) for (const k of kids.get(pids[i]) ?? []) pids.push(k)
  return pids
}

function psTime(t) {
  // [[dd-]hh:]mm:ss[.cc]
  let days = 0
  if (t.includes('-')) [days, t] = [Number(t.split('-')[0]), t.split('-')[1]]
  let secs = 0
  for (const p of t.split(':').map(Number)) secs = secs * 60 + p
  return days * 86400 + secs
}

/** { rssMB, cpuSec } somados na árvore de processos, ou null se o processo não existe mais. */
function sampleUnix(rootPid) {
  try {
    const pids = tree(rootPid)
    let rssKB = 0, cpu = 0
    if (LINUX) {
      for (const pid of pids) {
        try {
          const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
          const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
          cpu += (Number(f[11]) + Number(f[12])) / CLK_TCK
          const m = readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)
          if (m) rssKB += Number(m[1])
        } catch {}
      }
    } else {
      const out = execFileSync('ps', ['-o', 'rss=,time=', '-p', pids.join(',')]).toString().trim()
      for (const line of out.split('\n')) {
        const [rss, time] = line.trim().split(/\s+/)
        rssKB += Number(rss)
        cpu += psTime(time)
      }
    }
    return { rssMB: rssKB / 1024, cpuSec: cpu }
  } catch {
    return null
  }
}

// O coletor é separado do servidor para que a própria coleta não entre no consumo medido.
export function createSampler(server) {
  if (process.platform !== 'win32') return async () => sampleUnix(server.pid)

  const script = readFileSync(new URL('./windows-sample.ps1', import.meta.url), 'utf8')
  const monitor = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
  })
  const lines = createInterface({ input: monitor.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]()
  let reason = ''
  monitor.stderr.on('data', (data) => { reason += data })
  monitor.on('error', (error) => { reason = error.message })
  monitor.stdin.on('error', (error) => { reason ||= error.message })
  server.once('exit', () => monitor.kill())

  return async () => {
    const timer = setTimeout(() => {
      reason = 'o PowerShell não respondeu em 10 s'
      monitor.kill()
    }, 10_000)
    try {
      if (monitor.stdin.writable) monitor.stdin.write(`${server.pid}\n`)
      const { value } = await lines.next()
      const [bytes, ticks] = (value ?? '').split(' ').map(Number)
      if (!Number.isFinite(bytes) || !Number.isFinite(ticks)) {
        throw new Error(`Falha ao medir CPU e memória no Windows. ${reason || 'Verifique o acesso a Win32_Process.'}`)
      }
      return { rssMB: bytes / 1024 / 1024, cpuSec: ticks / 10_000_000 }
    } finally {
      clearTimeout(timer)
    }
  }
}
