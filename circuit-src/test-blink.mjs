// Step 1 check: Blink compiles on the service, runs in the browser, and pin 13 really toggles
// every 500 ms of simulated time. Serve the repo root on :8766 first.
// Usage: node test-blink.mjs <screenshot dir> [base url]
import puppeteer from 'puppeteer-core'

const OUT = process.argv[2] || '.'
const BASE = process.argv[3] || 'http://localhost:8766/circuit/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--window-size=1440,900'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

await page.goto(BASE, { waitUntil: 'load', timeout: 60000 })
await page.waitForSelector('[data-testid=run]')
await page.screenshot({ path: `${OUT}/circuit_idle.png` })

// 1. Blink
const t0 = Date.now()
await page.click('[data-testid=run]')
await page.waitForFunction(() => window.__circuit.getState().status === 'running', { timeout: 60000 })
check('compiles and starts', true, `${Date.now() - t0} ms from Run to running`)

const samples = []
const wallStart = Date.now()
const simStart = await page.evaluate(() => window.__circuit.getState().seconds)
for (let i = 0; i < 40; i++) {
  samples.push(await page.$eval('[data-testid=led13]', (el) => el.getAttribute('data-on')))
  await sleep(100)
}
const wall = (Date.now() - wallStart) / 1000
const sim = (await page.evaluate(() => window.__circuit.getState().seconds)) - simStart
let toggles = 0
for (let i = 1; i < samples.length; i++) if (samples[i] !== samples[i - 1]) toggles++
check('LED on pin 13 blinks', toggles >= 5 && toggles <= 10, `${toggles} changes in ${wall.toFixed(1)} s (expect ~8)`)
check('LED drawing follows the pin', await page.$eval('[data-testid=led13]', (el) => el.value === (el.getAttribute('data-on') === '1')))
check('runs at real speed', sim / wall > 0.8 && sim / wall < 1.2, `simulated ${sim.toFixed(2)} s in ${wall.toFixed(2)} s wall`)
const serial = await page.$eval('[data-testid=serial]', (el) => el.textContent)
check('serial output arrives', serial.includes('Hello from Adem Circuit') && serial.includes('on') && serial.includes('off'),
  JSON.stringify(serial.slice(0, 60)))
await page.screenshot({ path: `${OUT}/circuit_running.png` })

await page.click('[data-testid=run]') // Stop
await sleep(300)
check('stops', await page.evaluate(() => window.__circuit.getState().status === 'stopped'))

// 2. A sketch with a mistake shows the compiler's message with the line number.
await page.evaluate(() => window.__circuit.getState().setCode('void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}\n'))
await page.click('[data-testid=run]')
await page.waitForFunction(() => window.__circuit.getState().status === 'failed', { timeout: 60000 })
const log = await page.$eval('[data-testid=log]', (el) => el.textContent)
check('compile error is shown', /sketch\.ino:\d+:\d+: error/.test(log), JSON.stringify(log.split('\n').find((l) => l.includes('error')) || ''))
await page.screenshot({ path: `${OUT}/circuit_error.png` })

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
console.log(results.join('\n'))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
