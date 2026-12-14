// Every guide's "Run" link opens its circuit, compiles, runs, and does what the page says.
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-guides.mjs [site root]
// Makes 14 compiles: stay under the service's 30-a-minute limit (don't run twice in a row).
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'

const ROOT = process.argv[2] || 'http://127.0.0.1:8766'
const GUIDES = JSON.parse(readFileSync(new URL('./guides.json', import.meta.url)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)
  console.log(results[results.length - 1])
}

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })
const errors = []

const prop = (p, part, key) => p.$eval(`[data-part=${part}] > *`, (el, k) => el[k], key)
const serial = (p) => p.evaluate(() => window.__circuit.getState().serial)
const stats = (p) => p.evaluate(() => window.__circuit.getState().stats)
async function sample(p, fn, n = 20, every = 120) {
  const out = []
  for (let i = 0; i < n; i++) { out.push(await fn()); await sleep(every) }
  return out
}

// What each guide's demo must show once it runs.
const EXPECT = {
  'ultrasonic-sensor': async (p) => { await sleep(800); const s = await serial(p); return [/distance_cm:75/.test(s), s.slice(-40)] },
  'push-button': async (p) => {
    await sleep(400)
    await p.evaluate(() => window.__circuit.getState().press('button1', true)); await sleep(150)
    await p.evaluate(() => window.__circuit.getState().press('button1', false)); await sleep(300)
    const lit = await prop(p, 'led1', 'value')
    return [lit === true && /LED on/.test(await serial(p)), `lit ${lit}`]
  },
  'potentiometer': async (p) => { await sleep(800); const s = await serial(p); const m = /raw:(\d+)/.exec(s); return [!!m && Math.abs(+m[1] - 700) < 5 && (await prop(p, 'led1', 'brightness')) > 0.3, m?.[0]] },
  pwm: async (p) => { const d = await sample(p, async () => (await stats(p))?.duty[9] ?? 0, 15, 150); return [Math.max(...d) - Math.min(...d) > 0.3, d.map((x) => x.toFixed(2)).join(' ')] },
  buzzer: async (p) => { const f = await sample(p, async () => (await stats(p))?.freq[8] ?? 0, 20, 100); return [f.some((x) => x > 400), Math.max(...f).toFixed(0) + ' Hz max'] },
  'servo-motor': async (p) => { await sleep(600); const a = await prop(p, 'servo1', 'angle'); await sleep(600); const b = await prop(p, 'servo1', 'angle'); return [Math.abs(a - b) > 10, `${a?.toFixed(0)}° -> ${b?.toFixed(0)}°`] },
  'serial-monitor-plotter': async (p) => { await sleep(800); const s = await serial(p); return [/knob:\d+,wave:\d+/.test(s), s.slice(-30)] },
  millis: async (p) => {
    const r = await sample(p, async () => (await stats(p))?.read ?? 0, 20, 80)
    const t13 = new Set(r.map((x) => (x >> 13) & 1)).size, t12 = new Set(r.map((x) => (x >> 12) & 1)).size
    return [t13 === 2 && t12 === 2, `D13 ${t13 === 2 ? 'toggles' : 'stuck'}, D12 ${t12 === 2 ? 'toggles' : 'stuck'}`]
  },
  blink: async (p) => { const v = await sample(p, () => prop(p, 'led1', 'value'), 22, 120); return [v.includes(true) && v.includes(false)] },
  'dc-motor-l298n': async (p) => { const v = await sample(p, () => p.$eval('[data-part=motor1] [data-testid=motor-speed]', (e) => e.textContent), 25, 150); return [v.some((x) => x.startsWith('+')) && v.some((x) => x !== '+0%' && x !== 'STOP'), [...new Set(v)].slice(0, 6).join(' ')] },
  'lcd-i2c': async (p) => { await p.waitForFunction(() => window.__circuit.getState().lcd?.display, { timeout: 8000 }).catch(() => {}); await sleep(1500); const t = await p.$eval('[data-part=lcd1] > *', (el) => String.fromCharCode(...el.characters)); return [t.startsWith('Hello, robot!') && /^Up \d+ s/.test(t.slice(16)), JSON.stringify(t)] },
  'rgb-led': async (p) => { await sleep(400); const c = [await prop(p, 'rgb1', 'ledRed'), await prop(p, 'rgb1', 'ledGreen'), await prop(p, 'rgb1', 'ledBlue')]; return [c[0] > 0.9 && c[1] < 0.05, c.map((x) => x.toFixed(2)).join(' ')] },
  'traffic-light': async (p) => { await sleep(500); const v = [await prop(p, 'led1', 'value'), await prop(p, 'led2', 'value'), await prop(p, 'led3', 'value')]; return [!v[0] && !v[1] && v[2], `red ${v[0]} yellow ${v[1]} green ${v[2]}`] },
  'stepper-motor': async (p) => { const v = await sample(p, () => p.$eval('[data-testid=stepper-angle]', (e) => e.textContent), 12, 150); return [new Set(v).size > 3, [...new Set(v)].slice(0, 6).join(' ')] },
  'dht11-dht22-temperature-sensor': async (p) => { await p.waitForFunction(() => /humidity:[0-9.]+\r?\n/.test(window.__circuit.getState().serial), { timeout: 8000 }).catch(() => {}); const s = await serial(p); return [/temp_c:24\.0,temp_f:75\.2,humidity:45\.0/.test(s), s.trim().split('\n').pop()] },
  joystick: async (p) => { await sleep(600); const s = await serial(p); return [/x:0,y:0,pressed:0/.test(s), s.trim().split('\n').pop()] },
  keypad: async (p) => {
    await sleep(400)
    for (const i of [0, 1, 2, 4, 14]) { // 1 2 3 4 #
      await p.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, true), i); await sleep(150)
      await p.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, false), i); await sleep(150)
    }
    await sleep(200)
    const s = await serial(p)
    const lit = await prop(p, 'uno', 'led13')
    return [/\*\*\*\*\r?\nOpen/.test(s) && lit === true, JSON.stringify(s.replace(/\r/g, '').split('\n').filter(Boolean).slice(-2))]
  },
  '7-segment-display': async (p) => { const v = await sample(p, () => p.$eval('[data-part=segment1] > *', (el) => [...el.values].join('')), 12, 200); return [v.filter((x) => x !== '00000000').length > 5 && new Set(v).size >= 3, [...new Set(v)].join(' ')] },
  'pir-motion-sensor': async (p) => { await sleep(400); await p.click('[data-part=pir1] > *'); await sleep(400); const s = await serial(p); return [/Motion started/.test(s), s.trim().split('\n').pop()] },
  'oled-display': async (p) => {
    await sleep(1500)
    const px = await p.evaluate(() => { const o = window.__circuit.getState().oled; if (!o) return null; let n = 0; for (const b of o.buf) for (let i = 0; i < 8; i++) n += (b >> i) & 1; return { on: o.on, lit: n } })
    return [!!px?.on && px.lit > 300, JSON.stringify(px)]
  },
  'ldr-light-sensor': async (p) => { await sleep(800); const s = await serial(p); const b = await prop(p, 'led1', 'brightness'); return [/darkness:77\d,lamp:2\d\d/.test(s) && b > 0.6, `${s.trim().split('\n').pop()} led ${b?.toFixed(2)}`] },
  'online-editor': async (p) => { await sleep(1200); const s = await serial(p); return [/Compiled and running/.test(s) && /blinks: \d/.test(s), s.split('\n').filter(Boolean).slice(-1)[0]] },
}

for (const g of GUIDES) {
  const p = await browser.newPage()
  await p.setViewport({ width: 1440, height: 900 })
  p.on('pageerror', (e) => errors.push(`${g.slug}: ${e.message}`))
  await p.goto(ROOT + g.link, { waitUntil: 'load' })
  const opened = await p.waitForFunction((t) => window.__circuit?.getState().title === t, { timeout: 10000 }, g.title).then(() => true, () => false)
  await p.click('[data-testid=run]')
  const ran = await p.waitForFunction(() => ['running', 'failed'].includes(window.__circuit.getState().status), { timeout: 60000 }).then(() => p.evaluate(() => window.__circuit.getState().status), () => 'timeout')
  if (!opened || ran !== 'running') {
    const log = await p.evaluate(() => window.__circuit.getState().log)
    check(g.slug, false, `opened ${opened}, ${ran}: ${log.split('\n').slice(0, 3).join(' | ')}`)
  } else {
    const [ok, detail] = await EXPECT[g.slug](p)
    check(g.slug, ok, detail ?? '')
  }
  await p.close()
}
check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
