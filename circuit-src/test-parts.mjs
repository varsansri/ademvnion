// Step 2 check: every part works with a real sketch, plus the editing basics
// (drop from the parts list, wire two pins, delete, undo).
// Serve the repo root on 127.0.0.1:8766 first. Usage: node test-parts.mjs <shot dir> [base url]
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
await page.waitForSelector('[data-part=uno]')
await sleep(400)

const W = (a, ap, b, bp) => ({ a: { part: a, pin: ap }, b: { part: b, pin: bp }, points: [] })
const uno = { id: 'uno', type: 'uno', x: 40, y: 200, attrs: {} }
let wn = 0
const wires = (...ws) => ws.map((w) => ({ id: `w${++wn}`, ...w }))

async function runProject(name, circuit, code, until, timeout = 20000) {
  await page.evaluate((c, k) => { const s = window.__circuit.getState(); s.stop(); s.loadProject(c, k) }, circuit, code)
  await sleep(150)
  await page.evaluate(() => window.__circuit.getState().run())
  try {
    await page.waitForFunction(until, { timeout, polling: 100 })
    return true
  } catch {
    const st = await page.evaluate(() => { const s = window.__circuit.getState(); return { status: s.status, log: s.log.slice(0, 300), serial: s.serial.slice(-200) } })
    console.log(`  (${name} timed out)`, JSON.stringify(st))
    return false
  }
}
const prop = (part, key) => page.$eval(`[data-part=${part}] > *`, (el, k) => el[k], key)
const serialHas = (re) => new Function(`return ${re}.test(window.__circuit.getState().serial)`)

// 1. The starting project: Blink through a resistor.
await page.evaluate(() => window.__circuit.getState().run())
await page.waitForFunction(() => window.__circuit.getState().status === 'running', { timeout: 60000 })
const seen = new Set()
for (let i = 0; i < 25; i++) { seen.add(await prop('led1', 'value')); await sleep(80) }
check('Blink: LED behind a resistor turns on and off', seen.has(true) && seen.has(false))
await page.screenshot({ path: `${OUT}/c2_blink.png` })

// 2. Button with INPUT_PULLUP lights the LED while pressed.
const okBtn = await runProject('button', {
  parts: [uno, { id: 'button1', type: 'button', x: 420, y: 60, attrs: { color: 'red' } },
    { id: 'led1', type: 'led', x: 560, y: 40, attrs: { color: 'green' } }],
  wires: wires(W('uno', '2', 'button1', '1.l'), W('button1', '2.l', 'uno', 'GND.1'), W('uno', '13', 'led1', 'A'), W('led1', 'C', 'uno', 'GND.1')),
}, `void setup(){pinMode(2,INPUT_PULLUP);pinMode(13,OUTPUT);Serial.begin(115200);}
void loop(){int b=digitalRead(2);digitalWrite(13,b==LOW);static int last=-1;if(b!=last){Serial.println(b==LOW?"pressed":"released");last=b;}delay(5);}`,
serialHas('/released/'))
await sleep(200)
const offBefore = await prop('led1', 'value')
await page.evaluate(() => window.__circuit.getState().press('button1', true))
await page.waitForFunction(serialHas('/pressed/'), { timeout: 3000 }).catch(() => {})
await sleep(150)
const onPressed = await prop('led1', 'value')
await page.evaluate(() => window.__circuit.getState().press('button1', false))
await sleep(300)
check('Button: pull-up reads HIGH, pressed reads LOW', okBtn && offBefore === false && onPressed === true && (await prop('led1', 'value')) === false,
  `before ${offBefore}, pressed ${onPressed}`)

// 3. Potentiometer on A0.
const okPot = await runProject('pot', {
  parts: [uno, { id: 'pot1', type: 'pot', x: 420, y: 40, attrs: { value: 1023 } }],
  wires: wires(W('pot1', 'GND', 'uno', 'GND.2'), W('pot1', 'VCC', 'uno', '5V'), W('pot1', 'SIG', 'uno', 'A0')),
}, `void setup(){Serial.begin(115200);} void loop(){Serial.println(analogRead(A0));delay(40);}`, serialHas('/102[0-3]\\r?\\n/'))
await page.evaluate(() => window.__circuit.getState().setAttr('pot1', 'value', 256, false))
const okPot2 = await page.waitForFunction(serialHas('/\\n25[0-9]\\r?\\n/'), { timeout: 3000 }).then(() => true, () => false)
check('Potentiometer: analogRead follows the knob', okPot && okPot2)

// 4. Servo to 90 degrees.
const okServo = await runProject('servo', {
  parts: [uno, { id: 'servo1', type: 'servo', x: 420, y: 40, attrs: {} }],
  wires: wires(W('servo1', 'GND', 'uno', 'GND.1'), W('servo1', 'V+', 'uno', '5V'), W('servo1', 'PWM', 'uno', '9')),
}, `#include <Servo.h>
Servo s; void setup(){s.attach(9);s.write(90);} void loop(){}`, () => window.__circuit.getState().status === 'running')
await sleep(600)
const angle = await prop('servo1', 'angle')
check('Servo: write(90) turns the horn to 90°', okServo && Math.abs(angle - 90) < 4, `angle ${angle?.toFixed?.(1)}`)

// 5. LCD over I2C.
const okLcd = await runProject('lcd', {
  parts: [uno, { id: 'lcd1', type: 'lcd', x: 420, y: 20, attrs: { address: 0x27 } }],
  wires: wires(W('lcd1', 'GND', 'uno', 'GND.1'), W('lcd1', 'VCC', 'uno', '5V'), W('lcd1', 'SDA', 'uno', 'A4'), W('lcd1', 'SCL', 'uno', 'A5')),
}, `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27,16,2);
void setup(){lcd.init();lcd.backlight();lcd.print("Hello robot");lcd.setCursor(0,1);lcd.print("Adem Circuit");} void loop(){}`,
() => { const el = document.querySelector('[data-part=lcd1] > *'); return el && String.fromCharCode(...el.characters).includes('Hello robot') })
const lcdText = await page.$eval('[data-part=lcd1] > *', (el) => String.fromCharCode(...el.characters))
check('LCD 16×2: both lines show the printed text', okLcd && lcdText.startsWith('Hello robot') && lcdText.slice(16).startsWith('Adem Circuit'), JSON.stringify(lcdText))
await page.screenshot({ path: `${OUT}/c2_lcd.png` })

// 6. Distance sensor.
const okSonar = await runProject('sonar', {
  parts: [uno, { id: 'sonar1', type: 'sonar', x: 420, y: 20, attrs: { cm: 50 } }],
  wires: wires(W('sonar1', 'VCC', 'uno', '5V'), W('sonar1', 'GND', 'uno', 'GND.2'), W('sonar1', 'TRIG', 'uno', '7'), W('sonar1', 'ECHO', 'uno', '6')),
}, `void setup(){pinMode(7,OUTPUT);pinMode(6,INPUT);Serial.begin(115200);}
void loop(){digitalWrite(7,LOW);delayMicroseconds(2);digitalWrite(7,HIGH);delayMicroseconds(10);digitalWrite(7,LOW);
long t=pulseIn(6,HIGH,30000);Serial.println(t/58);delay(60);}`, serialHas('/\\n(49|50|51)\\r?\\n/'))
await page.evaluate(() => window.__circuit.getState().setAttr('sonar1', 'cm', 120, false))
const okSonar2 = await page.waitForFunction(serialHas('/\\n(119|120|121)\\r?\\n/'), { timeout: 3000 }).then(() => true, () => false)
check('Distance sensor: pulseIn reads 50 cm, then 120 cm', okSonar && okSonar2)

// 7. Buzzer with tone().
const okBuzz = await runProject('buzzer', {
  parts: [uno, { id: 'buzzer1', type: 'buzzer', x: 420, y: 40, attrs: {} }],
  wires: wires(W('buzzer1', '2', 'uno', '8'), W('buzzer1', '1', 'uno', 'GND.1')),
}, `void setup(){tone(8,440);} void loop(){}`, () => (window.__circuit.getState().stats?.freq[8] ?? 0) > 0)
await sleep(200)
const freq = await page.evaluate(() => window.__circuit.getState().stats.freq[8])
check('Buzzer: tone(8, 440) plays 440 Hz', okBuzz && Math.abs(freq - 440) < 5 && (await prop('buzzer1', 'hasSignal')) === true, `${freq?.toFixed?.(1)} Hz`)

// 8. RGB LED with analogWrite.
const okRgb = await runProject('rgb', {
  parts: [uno, { id: 'rgb1', type: 'rgb', x: 420, y: 40, attrs: {} }],
  wires: wires(W('rgb1', 'R', 'uno', '9'), W('rgb1', 'G', 'uno', '10'), W('rgb1', 'B', 'uno', '11'), W('rgb1', 'COM', 'uno', 'GND.1')),
}, `void setup(){analogWrite(9,255);analogWrite(10,0);analogWrite(11,128);} void loop(){}`, () => window.__circuit.getState().status === 'running')
await sleep(500)
const [r, g, b] = [await prop('rgb1', 'ledRed'), await prop('rgb1', 'ledGreen'), await prop('rgb1', 'ledBlue')]
check('RGB LED: analogWrite mixes 100% red, 0% green, 50% blue', okRgb && r > 0.95 && g < 0.05 && Math.abs(b - 0.5) < 0.06, `r ${r?.toFixed(2)} g ${g?.toFixed(2)} b ${b?.toFixed(2)}`)

// 9. DC motor through the driver.
const okMotor = await runProject('motor', {
  parts: [uno, { id: 'motor1', type: 'motor', x: 420, y: 20, attrs: {} }],
  wires: wires(W('motor1', 'IN1', 'uno', '4'), W('motor1', 'IN2', 'uno', '7'), W('motor1', 'EN', 'uno', '5'), W('motor1', 'GND', 'uno', 'GND.1')),
}, `void setup(){pinMode(4,OUTPUT);pinMode(7,OUTPUT);digitalWrite(4,HIGH);digitalWrite(7,LOW);analogWrite(5,128);} void loop(){}`,
() => window.__circuit.getState().status === 'running')
await sleep(500)
const motorText = await page.$eval('[data-part=motor1] [data-testid=motor-speed]', (el) => el.textContent)
check('DC motor: IN1 high, EN at half speed turns forward at ~50%', okMotor && /^\+(4[8-9]|5[0-2])%$/.test(motorText), motorText)
await page.screenshot({ path: `${OUT}/c2_motor.png` })
await page.evaluate(() => window.__circuit.getState().stop())

// 10. Editing: drop a part from the list, wire it, delete, undo.
await page.evaluate(() => { const s = window.__circuit.getState(); s.loadProject({ parts: [{ id: 'uno', type: 'uno', x: 40, y: 200, attrs: {} }], wires: [] }, 'void setup(){}\nvoid loop(){}\n') })
await sleep(300)
const item = await page.$('.palette-item[data-type=led]')
const ib = await item.boundingBox()
const cb = await (await page.$('.board-box')).boundingBox()
await page.mouse.move(ib.x + 40, ib.y + ib.height / 2)
await page.mouse.down()
await page.mouse.move(ib.x + 120, ib.y + 30, { steps: 5 })
await page.mouse.move(cb.x + cb.width * 0.7, cb.y + 120, { steps: 10 })
await page.mouse.up()
await sleep(200)
const parts = await page.evaluate(() => window.__circuit.getState().circuit.parts.map((p) => p.type))
check('Drag an LED from the parts list onto the board', parts.includes('led'), parts.join(','))

const pinBox = async (sel) => (await page.$(`[data-pin="${sel}"]`)).boundingBox()
const p1 = await pinBox('led1:A'), p2 = await pinBox('uno:12')
await page.mouse.click(p1.x + p1.width / 2, p1.y + p1.height / 2)
await sleep(100)
await page.mouse.move(p1.x + 20, p2.y - 40, { steps: 4 })
await page.mouse.click(p2.x + p2.width / 2, p2.y + p2.height / 2)
await sleep(150)
const w = await page.evaluate(() => window.__circuit.getState().circuit.wires.map((x) => `${x.a.part}:${x.a.pin}-${x.b.part}:${x.b.pin}`))
check('Click two pins to wire them', w.includes('led1:A-uno:12'), w.join(','))
await page.screenshot({ path: `${OUT}/c2_wired.png` })

await page.keyboard.press('Delete')
await sleep(100)
const afterDel = await page.evaluate(() => window.__circuit.getState().circuit.wires.length)
await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control')
await sleep(100)
const afterUndo = await page.evaluate(() => window.__circuit.getState().circuit.wires.length)
check('Delete removes the selected wire, Ctrl Z brings it back', afterDel === 0 && afterUndo === 1, `${afterDel} then ${afterUndo}`)

check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
