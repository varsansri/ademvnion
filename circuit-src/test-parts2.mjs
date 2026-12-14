// Batch 2 parts: each one works with the library or code a tutorial would use.
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-parts2.mjs <shot dir> [base url]
// About 9 compiles: don't run it straight after another suite (30 a minute limit).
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
page.on('console', (m) => { if (m.type() === 'error' && !/429/.test(m.text())) errors.push(m.text()) })
await page.goto(BASE, { waitUntil: 'load', timeout: 60000 })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'load' })
await page.waitForSelector('[data-part=uno]')
await sleep(400)

const W = (a, ap, b, bp) => ({ a: { part: a, pin: ap }, b: { part: b, pin: bp }, points: [] })
const uno = { id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} }
let wn = 0
const wires = (...ws) => ws.map((w) => ({ id: `w${++wn}`, ...w }))
const st = () => page.evaluate(() => window.__circuit.getState())
const serial = () => page.evaluate(() => window.__circuit.getState().serial)

async function runProject(name, circuit, code, until, timeout = 25000) {
  await page.evaluate((c, k) => { const s = window.__circuit.getState(); s.stop(); s.loadProject(c, k) }, circuit, code)
  await sleep(150)
  await page.evaluate(() => window.__circuit.getState().run())
  try {
    await page.waitForFunction(until, { timeout, polling: 100 })
    return true
  } catch {
    const s = await page.evaluate(() => { const s = window.__circuit.getState(); return { status: s.status, log: s.log.slice(0, 400), serial: s.serial.slice(-200) } })
    console.log(`  (${name} timed out)`, JSON.stringify(s))
    return false
  }
}
const lastLine = (s) => s.trim().split('\n').pop()
const setAttr = (id, k, v) => page.evaluate((id, k, v) => window.__circuit.getState().setAttr(id, k, v, false), id, k, v)

// 1. DHT22 through the DHT sensor library, then DHT11, then a change while running.
const dhtCircuit = (model) => ({
  parts: [uno, { id: 'dht1', type: 'dht', x: 380, y: 30, attrs: { model, temp: 23.5, hum: 41 } }],
  wires: wires(W('dht1', 'VCC', 'uno', '5V'), W('dht1', 'GND', 'uno', 'GND.2'), W('dht1', 'SDA', 'uno', '2')),
})
const dhtCode = (model) => `#include <DHT.h>
DHT dht(2, ${model});
void setup() { Serial.begin(9600); dht.begin(); }
void loop() {
  float h = dht.readHumidity(), t = dht.readTemperature();
  if (isnan(h) || isnan(t)) Serial.println("fail");
  else { Serial.print("t:"); Serial.print(t, 1); Serial.print(",h:"); Serial.println(h, 1); }
  delay(2000);
}
`
let ok = await runProject('DHT22', dhtCircuit('DHT22'), dhtCode('DHT22'), () => /\n/.test(window.__circuit.getState().serial))
let s = await serial()
check('DHT22: library reads 23.5 °C and 41% humidity', ok && /t:23\.5,h:41\.0/.test(s), lastLine(s))
await setAttr('dht1', 'temp', -7.5)
await page.waitForFunction(() => /t:-7\.5/.test(window.__circuit.getState().serial), { timeout: 8000 }).catch(() => {})
s = await serial()
check('DHT22: moving the slider to -7.5 °C reaches the sketch', /t:-7\.5/.test(s), lastLine(s))
ok = await runProject('DHT11', { ...dhtCircuit('DHT11'), parts: [uno, { id: 'dht1', type: 'dht', x: 380, y: 30, attrs: { model: 'DHT11', temp: 23.5, hum: 41 } }] }, dhtCode('DHT11'), () => /\n/.test(window.__circuit.getState().serial))
s = await serial()
check('DHT11: library reads 23.5 °C and 41%', ok && /t:23\.5,h:41\.0/.test(s), lastLine(s))

// 2. Stepper library turns a 28BYJ-48 a quarter turn, then back.
ok = await runProject('Stepper', {
  parts: [uno, { id: 'stepper1', type: 'stepper', x: 360, y: 30, attrs: {} }],
  wires: wires(W('stepper1', 'IN1', 'uno', '8'), W('stepper1', 'IN2', 'uno', '9'), W('stepper1', 'IN3', 'uno', '10'), W('stepper1', 'IN4', 'uno', '11'),
    W('stepper1', 'VCC', 'uno', '5V'), W('stepper1', 'GND', 'uno', 'GND.2')),
}, `#include <Stepper.h>
Stepper motor(2048, 8, 10, 9, 11);
void setup() { Serial.begin(9600); motor.setSpeed(15); motor.step(512); Serial.println("quarter"); delay(300); motor.step(-512); Serial.println("back"); }
void loop() {}
`, () => /back/.test(window.__circuit.getState().serial), 30000)
const angles = []
const a1 = await page.$eval('[data-testid=stepper-angle]', (e) => e.textContent)
check('Stepper: step(512) then step(-512) ends back at 0°', ok && a1 === '0°', a1)
ok = await runProject('Stepper 2', await page.evaluate(() => window.__circuit.getState().circuit), `#include <Stepper.h>
Stepper motor(2048, 8, 10, 9, 11);
void setup() { Serial.begin(9600); motor.setSpeed(15); motor.step(512); Serial.println("done"); }
void loop() {}
`, () => /done/.test(window.__circuit.getState().serial), 30000)
await sleep(200)
const a2 = await page.$eval('[data-testid=stepper-angle]', (e) => e.textContent)
check('Stepper: step(512) is a quarter turn (90°)', ok && a2 === '90°', a2)

// 3. Joystick: analogRead follows the stick, the press reads LOW.
ok = await runProject('Joystick', {
  parts: [uno, { id: 'joystick1', type: 'joystick', x: 380, y: 20, attrs: { x: 100, y: -100 } }],
  wires: wires(W('joystick1', 'VCC', 'uno', '5V'), W('joystick1', 'GND', 'uno', 'GND.2'), W('joystick1', 'HORZ', 'uno', 'A0'), W('joystick1', 'VERT', 'uno', 'A1'), W('joystick1', 'SEL', 'uno', '2')),
}, `void setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); }
void loop() { Serial.print("x:"); Serial.print(analogRead(A0)); Serial.print(",y:"); Serial.print(analogRead(A1)); Serial.print(",sw:"); Serial.println(digitalRead(2)); delay(50); }
`, () => /sw:\d\r?\n/.test(window.__circuit.getState().serial))
s = await serial()
check('Joystick: right reads 1023, down reads 0, not pressed reads 1', ok && /x:1023,y:0,sw:1/.test(s), lastLine(s))
await page.evaluate(() => window.__circuit.getState().press('joystick1', true))
await setAttr('joystick1', 'x', 0)
await sleep(400)
s = await serial()
check('Joystick: centre reads about 512 and pressing reads 0', /x:51[12],y:0,sw:0/.test(lastLine(s)), lastLine(s))

// 4. Keypad library sees a pressed key.
ok = await runProject('Keypad', {
  parts: [uno, { id: 'keypad1', type: 'keypad', x: 420, y: -120, attrs: {} }],
  wires: wires(W('keypad1', 'R1', 'uno', '9'), W('keypad1', 'R2', 'uno', '8'), W('keypad1', 'R3', 'uno', '7'), W('keypad1', 'R4', 'uno', '6'),
    W('keypad1', 'C1', 'uno', '5'), W('keypad1', 'C2', 'uno', '4'), W('keypad1', 'C3', 'uno', '3'), W('keypad1', 'C4', 'uno', '2')),
}, `#include <Keypad.h>
const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};
byte rowPins[ROWS] = {9, 8, 7, 6};
byte colPins[COLS] = {5, 4, 3, 2};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);
void setup() { Serial.begin(9600); Serial.println("ready"); }
void loop() { char k = keypad.getKey(); if (k) { Serial.print("key:"); Serial.println(k); } }
`, () => /ready/.test(window.__circuit.getState().serial))
for (const i of [6, 14]) { // '6' and '#'
  await page.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, true), i); await sleep(250)
  await page.evaluate((i) => window.__circuit.getState().press(`keypad1:k${i}`, false), i); await sleep(250)
}
s = await serial()
check('Keypad: pressing 6 then # prints both keys', ok && /key:6\r?\nkey:#/.test(s), JSON.stringify(s.replace(/\r/g, '').split('\n').filter(Boolean).slice(-2)))

// 5. OLED through Adafruit SSD1306: text appears as lit pixels.
ok = await runProject('OLED', {
  parts: [uno, { id: 'oled1', type: 'oled', x: 360, y: 40, attrs: { address: 0x3c } }],
  wires: wires(W('oled1', 'GND', 'uno', 'GND.2'), W('oled1', 'VIN', 'uno', '5V'), W('oled1', 'DATA', 'uno', 'A4'), W('oled1', 'CLK', 'uno', 'A5')),
}, `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire, -1);
void setup() {
  Serial.begin(9600);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) { Serial.println("no oled"); for (;;); }
  display.clearDisplay();
  display.fillRect(0, 0, 128, 16, SSD1306_WHITE);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 32);
  display.setTextSize(2);
  display.println("Hi");
  display.display();
  Serial.println("drawn");
}
void loop() {}
`, () => /drawn|no oled/.test(window.__circuit.getState().serial))
await sleep(300)
const px = await page.evaluate(() => {
  const o = window.__circuit.getState().oled
  if (!o) return null
  const lit = (x, y) => (o.buf[(y >> 3) * 128 + x] >> (y & 7)) & 1
  let top = 0, text = 0, empty = 0
  for (let y = 0; y < 16; y++) for (let x = 0; x < 128; x++) top += lit(x, y)
  for (let y = 32; y < 48; y++) for (let x = 0; x < 24; x++) text += lit(x, y)
  for (let y = 50; y < 64; y++) for (let x = 0; x < 128; x++) empty += lit(x, y)
  return { on: o.on, top, text, empty }
})
check('OLED: Adafruit library draws the bar and the text', ok && px?.on && px.top === 2048 && px.text > 40 && px.empty === 0, JSON.stringify(px))
await page.screenshot({ path: `${OUT}/p2_oled.png` })

// 6. Light sensor: darker = higher reading, DO goes HIGH in the dark.
ok = await runProject('LDR', {
  parts: [uno, { id: 'ldr1', type: 'ldr', x: 380, y: 60, attrs: { lux: 1000 } }],
  wires: wires(W('ldr1', 'VCC', 'uno', '5V'), W('ldr1', 'GND', 'uno', 'GND.2'), W('ldr1', 'AO', 'uno', 'A0'), W('ldr1', 'DO', 'uno', '7')),
}, `void setup() { Serial.begin(9600); pinMode(7, INPUT); }
void loop() { Serial.print("light:"); Serial.print(analogRead(A0)); Serial.print(",dark:"); Serial.println(digitalRead(7)); delay(50); }
`, () => /dark:\d\r?\n/.test(window.__circuit.getState().serial))
const bright = lastLine(await serial())
await setAttr('ldr1', 'lux', 2)
await sleep(400)
const dark = lastLine(await serial())
const num = (l) => Number(/light:(\d+)/.exec(l)?.[1] ?? -1)
check('LDR: bright reads low with DO 0, dark reads high with DO 1', ok && num(bright) < 300 && /dark:0/.test(bright) && num(dark) > 900 && /dark:1/.test(dark), `${bright} | ${dark}`)

// 7. PIR: OUT is LOW, goes HIGH on motion for the hold time.
ok = await runProject('PIR', {
  parts: [uno, { id: 'pir1', type: 'pir', x: 400, y: 40, attrs: { hold: 1 } }],
  wires: wires(W('pir1', 'VCC', 'uno', '5V'), W('pir1', 'GND', 'uno', 'GND.2'), W('pir1', 'OUT', 'uno', '2')),
}, `void setup() { Serial.begin(9600); pinMode(2, INPUT); }
void loop() { Serial.println(digitalRead(2) ? "motion" : "still"); delay(100); }
`, () => /still/.test(window.__circuit.getState().serial))
await page.evaluate(() => window.__circuit.getState().clearSerial())
await page.click('[data-part=pir1] > *')
await sleep(500)
const during = await serial()
await sleep(1300)
await page.evaluate(() => window.__circuit.getState().clearSerial())
await sleep(400)
const after = await serial()
check('PIR: clicking the sensor reads motion, then still after 1 s', ok && /motion/.test(during) && !/motion/.test(after) && /still/.test(after))

// 8. 7-segment: the digit 3 lights a, b, c, d, g.
ok = await runProject('7-seg', {
  parts: [uno, { id: 'segment1', type: 'segment', x: 420, y: 40, attrs: { common: 'cathode', color: 'red' } }],
  wires: wires(...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'].map((seg, i) => W('segment1', seg, 'uno', String(2 + i))), W('segment1', 'COM.1', 'uno', 'GND.1')),
}, `const byte digits[10] = {0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111};
void show(int n) { for (int s = 0; s < 7; s++) digitalWrite(2 + s, bitRead(digits[n], s)); }
void setup() { for (int p = 2; p <= 9; p++) pinMode(p, OUTPUT); show(3); Serial.begin(9600); Serial.println("ok"); }
void loop() {}
`, () => /ok/.test(window.__circuit.getState().serial))
await sleep(200)
const v = await page.$eval('[data-part=segment1] > *', (el) => [...el.values].join(''))
check('7-segment: show(3) lights segments a b c d g', ok && v === '11110010', v)
await page.screenshot({ path: `${OUT}/p2_segment.png` })

check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
