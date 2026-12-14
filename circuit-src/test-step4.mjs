// Step 4 check: rename, share link round trip, broken and hostile links, a damaged
// save, the "too many runs" answer, and worst-case data on screen (break-ui).
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-step4.mjs <shot dir> [base url]
import puppeteer from 'puppeteer-core'
import { deflateRawSync } from 'node:zlib'

const OUT = process.argv[2] || '.'
const BASE = process.argv[3] || 'http://127.0.0.1:8766/circuit/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)
  console.log(results[results.length - 1])
}
const link = (obj) => BASE + '#p=' + deflateRawSync(Buffer.from(JSON.stringify(obj))).toString('base64url')

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--window-size=1440,900'],
})
const errors = []
async function newPage(width = 1440, height = 900) {
  const page = await browser.newPage()
  await page.setViewport({ width, height })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400 && r.status() !== 429) console.log('   (', r.status(), r.url().slice(0, 120), ')') })
  page.on('console', (m) => { if (m.type() === 'error' && !/umami|hb\.js|hanubees|net::ERR|429/i.test(m.text())) errors.push(m.text()) })
  // Capture what Share copies.
  await page.evaluateOnNewDocument(() => {
    window.__copied = null
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copied = t } }, configurable: true })
  })
  return page
}
const titleOf = (page) => page.$eval('[data-testid=title]', (e) => e.textContent)
const toastText = (page) => page.$$eval('.toast', (ts) => ts.map((t) => t.textContent).join(' | '))
const store = (page, fn) => page.evaluate(fn)

// 1. Rename.
const page = await newPage()
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'load' })
await page.waitForSelector('[data-testid=title]')
await page.click('[data-testid=title]')
await page.keyboard.type('Rover v1')
await page.keyboard.press('Enter')
await sleep(600)
await page.reload({ waitUntil: 'load' })
await page.waitForSelector('[data-testid=title]')
check('Rename the project, and it survives a reload', (await titleOf(page)) === 'Rover v1', await titleOf(page))

// 2. Share copies a link with the whole project.
await page.evaluate(() => window.__circuit.getState().setCode('// shared sketch\nvoid setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); }\n'))
await page.click('[data-testid=share]')
await sleep(500)
const copied = await page.evaluate(() => window.__copied)
check('Share copies a link', typeof copied === 'string' && copied.startsWith(BASE + '#p='), copied ? `${copied.length} characters` : 'nothing copied')
check('Share says so', /Link copied/.test(await toastText(page)))
const wiresBefore = await store(page, () => window.__circuit.getState().circuit.wires.length)

// 3. Open it in a fresh browser with a different project saved.
const ctx = await browser.createBrowserContext()
const fresh = await ctx.newPage()
await fresh.setViewport({ width: 1440, height: 900 })
fresh.on('pageerror', (e) => errors.push(e.message))
await fresh.goto(BASE, { waitUntil: 'load' })
await fresh.evaluate(() => window.__circuit.getState().setTitle('My own thing'))
await sleep(600)
await fresh.goto(copied, { waitUntil: 'load' })
await fresh.waitForFunction(() => window.__circuit.getState().title === 'Rover v1', { timeout: 10000 }).catch(() => {})
const got = await fresh.evaluate(() => ({ s: window.__circuit.getState(), hash: location.hash }))
check('A shared link opens the same circuit and code', got.s.title === 'Rover v1' && got.s.code.startsWith('// shared sketch') && got.s.circuit.wires.length === wiresBefore)
check('The link is cleared after opening, so a reload keeps edits', got.hash === '')
const undo = await fresh.$('.toast [data-button]')
if (undo) { await undo.click(); await sleep(400) }
check('Undo on the toast brings back your own project', !!undo && (await fresh.evaluate(() => window.__circuit.getState().title)) === 'My own thing')
await ctx.close()

// 4. A link cut short.
const p4 = await newPage()
await p4.goto(BASE + '#p=AbCdEf-not-a-real-project', { waitUntil: 'load' })
await sleep(1200)
check('A broken link explains itself and leaves your project alone', /could not be opened/.test(await toastText(p4)) && (await titleOf(p4)) === 'Rover v1')
await p4.close()

// 5. A hostile link: bad part types, wires to nowhere, markup in the title, an absurd title.
const hostile = link({
  title: '<img src=x onerror="window.__pwned=1"> ' + 'W'.repeat(300),
  code: 'void setup(){}\nvoid loop(){}\n',
  circuit: {
    parts: [
      { id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} },
      { id: 'led1', type: 'led', x: 1e308, y: -1e308, attrs: { color: 'red', __proto__: { x: 1 }, evil: 'x'.repeat(500) } },
      { id: 'bomb', type: 'nuclear', x: 0, y: 0, attrs: {} },
      { id: 'led1', type: 'led', x: 0, y: 0, attrs: {} },
      { id: '../../etc', type: 'led', x: 0, y: 0, attrs: {} },
    ],
    wires: [
      { id: 'w1', a: { part: 'uno', pin: '13' }, b: { part: 'led1', pin: 'A' }, points: [[1, 2], ['a', 'b'], [NaN, 3]] },
      { id: 'w2', a: { part: 'uno', pin: '12' }, b: { part: 'ghost', pin: 'A' }, points: [] },
      { id: 'w3', a: { part: 'uno', pin: '<script>' }, b: { part: 'led1', pin: 'C' }, points: [] },
    ],
  },
})
const p5 = await newPage()
await p5.goto(hostile, { waitUntil: 'load' })
await sleep(1200)
const h = await p5.evaluate(() => { const s = window.__circuit.getState(); return { title: s.title, parts: s.circuit.parts.map((p) => p.id), wires: s.circuit.wires.map((w) => w.id), pwned: !!window.__pwned, x: s.circuit.parts[1]?.x } })
check('A hostile link is cleaned: only real parts and wires kept', JSON.stringify(h.parts) === '["uno","led1"]' && JSON.stringify(h.wires) === '["w1"]' && h.x === 5000, JSON.stringify(h))
check('Markup in a title is shown as text, never run', !h.pwned && [...h.title].length <= 60)
await p5.screenshot({ path: `${OUT}/c4_hostile.png` })
await p5.close()

// 6. A damaged save in this browser.
const p6 = await newPage()
await p6.goto(BASE, { waitUntil: 'load' })
await p6.evaluate(() => localStorage.setItem('adem-circuit:v1', JSON.stringify({ circuit: { parts: [{ id: 'x', type: 'warp-drive' }, null, 7], wires: [null] }, code: 'void setup(){}' })))
await p6.reload({ waitUntil: 'load' })
await sleep(800)
const parts6 = await p6.evaluate(() => window.__circuit.getState().circuit.parts.map((p) => p.type))
check('A damaged save still opens (bad parts dropped)', JSON.stringify(parts6) === '["uno"]', JSON.stringify(parts6))

// 7. The compile service says "too many runs".
await p6.setRequestInterception(true)
p6.on('request', (r) => {
  if (r.url().includes('adem-circuit-compile') && r.method() === 'POST') {
    r.respond({ status: 429, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Retry-After': '42' }, body: JSON.stringify({ ok: false, error: 'Too many runs in a row. Try again in 42 s.', retryAfter: 42 }) })
  } else r.continue()
})
await p6.click('[data-testid=run]')
await p6.waitForFunction(() => window.__circuit.getState().status === 'failed', { timeout: 10000 }).catch(() => {})
const shown = await p6.$eval('[data-testid=log]', (e) => e.textContent).catch(() => '')
check('Too many runs: the reason and the wait are shown', /Try again in 42 s/.test(shown), shown.slice(0, 80))
await p6.close()

// 8. Worst case on screen (break-ui): long names, many parts and wires, a flood of serial.
const many = { parts: [{ id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} }], wires: [] }
const types = ['led', 'button', 'pot', 'resistor', 'servo', 'buzzer']
for (let i = 1; i <= 59; i++) many.parts.push({ id: `p${i}`, type: types[i % types.length], x: 600 + (i % 10) * 120, y: (Math.floor(i / 10)) * 140, attrs: {} })
for (let i = 0; i < 40; i++) many.wires.push({ id: `w${i}`, a: { part: 'uno', pin: String(2 + (i % 12)) }, b: { part: `p${(i % 59) + 1}`, pin: '1' }, points: [] })
const wide = await newPage()
await wide.goto(link({ title: 'Ракета 火箭 🚀 robot with an unreasonably long project name that keeps going', code: '// ' + 'x'.repeat(400) + '\n' + 'void setup(){}\nvoid loop(){}\n', circuit: many }), { waitUntil: 'load' })
await sleep(1500)
await wide.evaluate(() => window.__circuit.setState({ serial: ('a-very-long-unbroken-serial-line-' .repeat(40) + '\n' + 'value 123\n'.repeat(1500)).slice(-20000) }))
await sleep(300)
const layout = await wide.evaluate(() => {
  const top = document.querySelector('.top').getBoundingClientRect()
  const run = document.querySelector('[data-testid=run]').getBoundingClientRect()
  const title = document.querySelector('[data-testid=title]').getBoundingClientRect()
  return { pageWide: document.documentElement.scrollWidth <= innerWidth, runVisible: run.right <= innerWidth && run.top >= top.top, titleFits: title.right < run.left, pins: document.querySelectorAll('.strip-names span').length }
})
check('Worst case: nothing pushes the page sideways or hides Run', layout.pageWide && layout.runVisible && layout.titleFits, JSON.stringify(layout))
await wide.screenshot({ path: `${OUT}/c4_worst_wide.png` })
await wide.setViewport({ width: 390, height: 844 })
await sleep(500)
const phone = await wide.evaluate(() => ({ pageWide: document.documentElement.scrollWidth <= innerWidth, run: !!document.querySelector('[data-testid=run]').offsetParent }))
check('Worst case on a phone: no sideways scroll, Run still there', phone.pageWide && phone.run, JSON.stringify(phone))
await wide.screenshot({ path: `${OUT}/c4_worst_phone.png` })

check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
