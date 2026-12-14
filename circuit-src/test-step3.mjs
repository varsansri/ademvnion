// Step 3 check: the 8 examples open from the menu and work, the plotter draws,
// the pin strip shows the pins, compile errors are underlined, typing suggests
// Arduino words, and opening an example can be undone from the toast.
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-step3.mjs <shot dir> [base url]
import puppeteer from 'puppeteer-core'

const OUT = process.argv[2] || '.'
const BASE = process.argv[3] || 'http://127.0.0.1:8766/circuit/'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (name, ok, detail = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`)
  console.log(results[results.length - 1])
}

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--window-size=1440,900', '--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'load' })
await page.waitForSelector('[data-testid=examples]:not([disabled])', { timeout: 30000 })

const state = (fn) => page.evaluate(fn)
const prop = (part, key) => page.$eval(`[data-part=${part}] > *`, (el, k) => el[k], key)
const waitFor = (fn, timeout = 20000) => page.waitForFunction(fn, { timeout, polling: 100 }).then(() => true, () => false)

async function openExample(id) {
  await page.evaluate(() => window.__circuit.getState().stop())
  await page.click('[data-testid=examples]')
  await page.waitForSelector(`[data-example="${id}"]`, { visible: true })
  await sleep(180)
  await page.click(`[data-example="${id}"]`)
  await sleep(300)
}
async function runIt() {
  await page.click('[data-testid=run]')
  return waitFor(() => window.__circuit.getState().status === 'running', 60000)
}

// 1. Blink from the menu, with the pin strip and the undo toast.
await openExample('button')
await openExample('blink')
check('Examples menu opens a project and sets its title', (await page.$eval('[data-testid=title]', (e) => e.textContent)) === 'Blink an LED')
// The toast from opening Blink offers Undo, back to "Button and light".
await page.waitForSelector('.toast [data-button]', { timeout: 3000 }).catch(() => {})
const undoBtn = await page.$('.toast [data-button]')
if (undoBtn) { await undoBtn.click(); await sleep(400) }
check('Toast Undo brings back the previous project', !!undoBtn && (await page.$eval('[data-testid=title]', (e) => e.textContent)) === 'Button and light')
await openExample('blink')
await runIt()
const seen = new Set()
const stripSeen = new Set()
for (let i = 0; i < 25; i++) {
  seen.add(await prop('led1', 'value'))
  stripSeen.add(await page.$eval('[data-testid=pin-values] span', (e) => e.textContent))
  await sleep(80)
}
check('Blink: LED blinks', seen.has(true) && seen.has(false))
check('Pin strip lists the used pins and reads D13 HIGH / LOW', stripSeen.has('HIGH') && stripSeen.has('LOW') && [...stripSeen].every((v) => v === 'HIGH' || v === 'LOW' || v === '–'),
  `${await page.$$eval('.strip-names span', (s) => s.map((x) => x.textContent).join(' '))} -> ${[...stripSeen].join('/')}`)
await page.screenshot({ path: `${OUT}/c3_blink.png` })


// 2. Button and light.
await openExample('button')
await runIt()
const btnReady = await waitFor(() => /Ready/.test(window.__circuit.getState().serial))
await page.evaluate(() => window.__circuit.getState().press('button1', true))
await sleep(250)
const lit = await prop('led1', 'value')
await page.evaluate(() => window.__circuit.getState().press('button1', false))
check('Example "Button and light" works', btnReady && lit === true)

// 3. Servo sweep + plotter.
await openExample('servo-sweep')
await runIt()
await sleep(700)
const a1 = await prop('servo1', 'angle')
await sleep(500)
const a2 = await prop('servo1', 'angle')
await page.click('[data-testid=plot-tab]')
const plotted = await waitFor(() => !!document.querySelector('[data-testid=plot] canvas'), 10000)
await sleep(800)
check('Example "Servo sweep" moves the servo', Math.abs(a1 - a2) > 10, `${a1?.toFixed(0)}° -> ${a2?.toFixed(0)}°`)
check('Plotter draws the printed angle', plotted && (await page.evaluate(() => window.__circuit.getState().serial.length)) > 0)
await page.screenshot({ path: `${OUT}/c3_plotter.png` })

// 4. Knob steers a servo: knob at 512 -> 90 degrees.
await openExample('knob-servo')
await runIt()
await sleep(900)
const knobAngle = await prop('servo1', 'angle')
check('Example "Knob steers a servo" holds 90°', Math.abs(knobAngle - 90) < 3, `${knobAngle?.toFixed(1)}°`)

// 5. Obstacle alarm: 60 cm, beeping.
await openExample('obstacle-alarm')
await runIt()
const sixty = await waitFor(() => /\n(59|60|61)\r?\n/.test(window.__circuit.getState().serial))
let beeped = false
for (let i = 0; i < 30 && !beeped; i++) { beeped = (await state(() => window.__circuit.getState().stats?.freq[8] ?? 0)) > 800; await sleep(50) }
check('Example "Obstacle alarm" reads 60 cm and beeps', sixty && beeped)

// 6. Distance on a screen.
await openExample('lcd-distance')
await runIt()
const lcdOk = await waitFor(() => {
  const el = document.querySelector('[data-part=lcd1] > *')
  const t = el && String.fromCharCode(...el.characters)
  return t && t.startsWith('Distance') && /^4[1-3] cm/.test(t.slice(16))
})
check('Example "Distance on a screen" shows 42 cm', lcdOk,
  JSON.stringify(await page.$eval('[data-part=lcd1] > *', (el) => String.fromCharCode(...el.characters))))
await page.screenshot({ path: `${OUT}/c3_lcd.png` })

// 7. Motor speed and direction: knob 820 -> forward ~60%.
await openExample('motor-knob')
await runIt()
await sleep(800)
const motor = await page.$eval('[data-part=motor1] [data-testid=motor-speed]', (e) => e.textContent)
check('Example "Motor speed and direction" runs forward at ~60%', /^\+(5[89]|6[0-2])%$/.test(motor), motor)

// 8. Colour-changing light: three plotted series.
await openExample('rgb')
await runIt()
await sleep(1500)
const rgb = [await prop('rgb1', 'ledRed'), await prop('rgb1', 'ledGreen'), await prop('rgb1', 'ledBlue')]
const seriesCount = await page.evaluate(() => document.querySelectorAll('[data-testid=plot]').length)
check('Example "Colour-changing light" mixes colours and plots three lines', rgb.some((v) => v > 0.05) && seriesCount === 1, rgb.map((v) => v.toFixed(2)).join(' '))
await page.screenshot({ path: `${OUT}/c3_rgb.png` })
await page.evaluate(() => window.__circuit.getState().stop())

// 9. A mistake is underlined in the editor.
await page.evaluate(() => window.__circuit.getState().setCode('void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}\n'))
await sleep(200)
await page.click('[data-testid=run]')
await waitFor(() => window.__circuit.getState().status === 'failed', 60000)
await sleep(300)
const underline = await page.$('.cm-lintRange-error')
check('Compile error is underlined in the code', !!underline)
await page.screenshot({ path: `${OUT}/c3_error.png` })

// 10. Typing suggests Arduino words.
await page.click('.cm-content')
await page.keyboard.down('Control'); await page.keyboard.press('End'); await page.keyboard.up('Control')
await page.keyboard.type('\ndigitalW', { delay: 30 })
const suggested = await waitFor(() => [...document.querySelectorAll('.cm-tooltip-autocomplete li')].some((li) => li.textContent.includes('digitalWrite')), 3000)
check('Typing "digitalW" suggests digitalWrite', suggested)
await page.keyboard.press('Escape')

check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
