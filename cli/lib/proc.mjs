// Amostragem de processo (tempo de CPU + RSS) de um servidor e de todos os processos filhos.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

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
export function sample(rootPid) {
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
