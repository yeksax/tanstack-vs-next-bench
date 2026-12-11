// Tira um screenshot de um HTML em PNG com o Chrome headless via protocolo DevTools.
// Sem dependências extras: usa o WebSocket nativo do Node (22+).
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  if (process.platform === 'win32') {
    const locations = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramW6432, process.env.LOCALAPPDATA]
    for (const file of ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'BraveSoftware/Brave-Browser/Application/brave.exe', 'Chromium/Application/chrome.exe']) {
      for (const root of locations) {
        if (root && existsSync(join(root, file))) return join(root, file)
      }
    }
  } else if (process.platform === 'darwin') {
    for (const name of ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser']) {
      const path = `/Applications/${name}.app/Contents/MacOS/${name}`
      if (existsSync(path)) return path
    }
  }
  const windows = process.platform === 'win32'
  const binaries = windows
    ? ['chrome.exe', 'msedge.exe', 'brave.exe', 'chromium.exe']
    : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']
  for (const bin of binaries) {
    try {
      const output = execFileSync(windows ? 'where.exe' : 'which', [bin], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
      const path = output.toString().split(/\r?\n/)[0].trim()
      if (path) return path
    } catch {}
  }
  return null
}

export async function renderPng(htmlPath, pngPath, { width = 1064, scale = 2 } = {}) {
  const chrome = findChrome()
  if (!chrome) return { skipped: 'nenhum navegador compatível encontrado (defina CHROME_PATH)' }
  if (typeof WebSocket === 'undefined') return { skipped: 'precisa do Node 22+ (WebSocket global)' }
  const userDir = mkdtempSync(join(tmpdir(), 'bench-chrome-'))
  const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${userDir}`, '--remote-debugging-port=0', 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    const wsUrl = await new Promise((res, rej) => {
      let buf = ''
      proc.once('error', (err) => { clearTimeout(timer); rej(err) })
      const timer = setTimeout(() => rej(new Error('o Chrome não iniciou')), 20000)
      proc.stderr.on('data', (d) => {
        buf += d
        const m = buf.match(/DevTools listening on (ws:\/\/\S+)/)
        if (m) { clearTimeout(timer); res(m[1]) }
      })
    })
    const ws = new WebSocket(wsUrl)
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
    let seq = 0
    const pending = new Map()
    const listeners = new Set()
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id)
        pending.delete(msg.id)
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result)
      } else for (const l of listeners) l(msg)
    }
    const send = (method, params = {}, sessionId) =>
      new Promise((res, rej) => {
        const id = ++seq
        pending.set(id, { res, rej })
        ws.send(JSON.stringify({ id, method, params, sessionId }))
      })
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    await send('Page.enable', {}, sessionId)
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, sessionId)
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: scale, mobile: false }, sessionId)
    const loaded = new Promise((r) => {
      const l = (m) => { if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) { listeners.delete(l); r() } }
      listeners.add(l)
    })
    await send('Page.navigate', { url: pathToFileURL(htmlPath).href }, sessionId)
    await loaded
    await sleep(400)
    const height = async () => (await send('Runtime.evaluate', { expression: 'Math.ceil(document.body.getBoundingClientRect().height)', returnByValue: true }, sessionId)).result.value
    let h = await height()
    await send('Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: scale, mobile: false }, sessionId)
    await sleep(400)
    h = await height()
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } }, sessionId)
    writeFileSync(pngPath, Buffer.from(shot.data, 'base64'))
    ws.send(JSON.stringify({ id: ++seq, method: 'Browser.close' }))
    ws.close()
    return { width: width * scale, height: h * scale }
  } finally {
    // Aguarda o navegador liberar o perfil temporário antes de apagá-lo no Windows.
    for (let i = 0; proc.pid && proc.exitCode === null && proc.signalCode === null && i < 30; i++) await sleep(100)
    if (proc.exitCode === null && proc.signalCode === null) proc.kill()
    rmSync(userDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 })
  }
}
