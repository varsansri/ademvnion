// A screenshot of every guide's circuit running, for its page.
// Serve the repo root on 127.0.0.1:8766 first, then:
//   node make-guide-shots.mjs <out dir>          (writes <slug>.png, 2160x1215)
//   python make-guide-images.py <out dir>        (writes ../img/guides/<slug>.webp)
//   python build_guides.py                       (pages pick the images up)
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'

const OUT = process.argv[2] || '.'
const GUIDES = JSON.parse(readFileSync(new URL('./guides.json', import.meta.url)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const WAIT = { 'lcd-i2c': 3500, 'traffic-light': 1200, 'servo-motor': 1400, 'dc-motor-l298n': 2200, pwm: 1700, 'dht11-dht22-temperature-sensor': 6500, '7-segment-display': 3300, 'stepper-motor': 2200 }

const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const p = await b.newPage()
await p.setViewport({ width: 1440, height: 810, deviceScaleFactor: 1.5 })
await p.goto('http://127.0.0.1:8766/circuit/', { waitUntil: 'load' })
for (const g of GUIDES) {
  await p.evaluate(() => localStorage.clear())
  await p.goto('http://127.0.0.1:8766/circuit/', { waitUntil: 'load' })
  await p.goto('http://127.0.0.1:8766' + g.link, { waitUntil: 'load' })
  await p.waitForFunction((t) => window.__circuit?.getState().title === t, { timeout: 10000 }, g.title)
  await p.click('[data-testid=run]')
  await p.waitForFunction(() => window.__circuit.getState().status === 'running', { timeout: 60000 })
  if (['serial-monitor-plotter', 'potentiometer', 'dht11-dht22-temperature-sensor', 'ldr-light-sensor', 'joystick'].includes(g.slug)) await p.click('[data-testid=plot-tab]')
  if (g.slug === 'joystick') await p.evaluate(() => { const s = window.__circuit.getState(); s.setAttr('joystick1', 'x', 70, false); s.setAttr('joystick1', 'y', 40, false) })
  await sleep(WAIT[g.slug] ?? 2500)
  if (g.slug === 'keypad') {
    for (const i of [0, 1, 2, 4, 14]) {
      await p.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, true), i); await sleep(120)
      await p.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, false), i); await sleep(120)
    }
    await sleep(300)
  }
  if (g.slug === 'pir-motion-sensor') { await p.click('[data-part=pir1] > *'); await sleep(400) }
  if (g.slug === 'push-button') {
    await p.evaluate(() => window.__circuit.getState().press('button1', true)); await sleep(120)
    await p.evaluate(() => window.__circuit.getState().press('button1', false)); await sleep(300)
  }
  await p.evaluate(() => document.querySelectorAll('[data-sonner-toaster] li').forEach((t) => t.remove()))
  await p.screenshot({ path: `${OUT}/${g.slug}.png` })
  await p.evaluate(() => window.__circuit.getState().stop())
  console.log(g.slug)
}
await b.close()
