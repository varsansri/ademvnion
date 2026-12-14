// Screenshot of the simulator for the /arduino-simulator/ landing page.
// Serve the repo root on 127.0.0.1:8766 first, then:
//   node make-shot.mjs <out dir>   (writes circuit-app.png, 2880x1800)
//   python make-shot-images.py <out dir>/circuit-app.png   (writes ../img/circuit-*.webp + og-circuit.jpg)
import puppeteer from 'puppeteer-core'

const OUT = process.argv[2] || '.'
const b = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
const p = await b.newPage()
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
await p.goto('http://127.0.0.1:8766/circuit/', { waitUntil: 'load' })
await p.evaluate(() => localStorage.clear())
await p.goto('http://127.0.0.1:8766/circuit/#ex=lcd-distance', { waitUntil: 'load' })
await new Promise((r) => setTimeout(r, 1200))
await p.click('[data-testid=run]')
await p.waitForFunction(() => window.__circuit.getState().status === 'running', { timeout: 60000 })
await new Promise((r) => setTimeout(r, 2500))
await p.evaluate(() => document.querySelectorAll('[data-sonner-toaster] li').forEach((t) => t.remove()))
await p.screenshot({ path: OUT + '/circuit-app.png' })
console.log('screen says:', await p.$eval('[data-part=lcd1] > *', (el) => String.fromCharCode(...el.characters).trim()))
await b.close()
