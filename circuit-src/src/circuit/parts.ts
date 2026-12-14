// The parts catalogue. Drawings come from @wokwi/elements (MIT) except the motor driver.
import '@wokwi/elements/dist/esm/arduino-uno-element.js'
import '@wokwi/elements/dist/esm/led-element.js'
import '@wokwi/elements/dist/esm/rgb-led-element.js'
import '@wokwi/elements/dist/esm/buzzer-element.js'
import '@wokwi/elements/dist/esm/lcd1602-element.js'
import '@wokwi/elements/dist/esm/servo-element.js'
import '@wokwi/elements/dist/esm/pushbutton-element.js'
import '@wokwi/elements/dist/esm/potentiometer-element.js'
import '@wokwi/elements/dist/esm/hc-sr04-element.js'
import '@wokwi/elements/dist/esm/resistor-element.js'
import type { Part, PartType } from './model'

export type Pin = { name: string; x: number; y: number }
export type Group = 'Output' | 'Input' | 'Passive' | 'Board'

export type PartDef = {
  type: PartType
  label: string
  short: string
  group: Group
  tag?: string // custom element; the motor driver is our own drawing
  defaults: Record<string, string | number>
  /** wires leave these pins sideways; all others leave up or down */
  sideways: (pin: string) => boolean
  hint: string
}

const all = () => true
const none = () => false

export const PARTS: PartDef[] = [
  { type: 'led', label: 'LED', short: 'LED', group: 'Output', tag: 'wokwi-led', defaults: { color: 'red' }, sideways: none,
    hint: 'Long leg (A) to a pin through a resistor, short leg (C) to GND.' },
  { type: 'rgb', label: 'RGB LED', short: 'RGB', group: 'Output', tag: 'wokwi-rgb-led', defaults: {}, sideways: none,
    hint: 'Common cathode. COM to GND; R, G and B to pins, analogWrite mixes the colour.' },
  { type: 'buzzer', label: 'Buzzer', short: 'Buzzer', group: 'Output', tag: 'wokwi-buzzer', defaults: {}, sideways: none,
    hint: 'Pin 2 to a pin, pin 1 to GND. Use tone(pin, frequency).' },
  { type: 'lcd', label: 'LCD 16×2 (I2C)', short: 'LCD', group: 'Output', tag: 'wokwi-lcd1602', defaults: { address: 0x27 }, sideways: all,
    hint: 'SDA to A4, SCL to A5. Library: LiquidCrystal_I2C, address 0x27.' },
  { type: 'servo', label: 'Servo motor', short: 'Servo', group: 'Output', tag: 'wokwi-servo', defaults: {}, sideways: all,
    hint: 'PWM to a pin, V+ to 5V, GND to GND. Library: Servo.' },
  { type: 'motor', label: 'DC motor + driver', short: 'Motor', group: 'Output', defaults: {}, sideways: none,
    hint: 'IN1/IN2 set the direction, EN sets the speed (analogWrite). GND to GND.' },
  { type: 'button', label: 'Push button', short: 'Button', group: 'Input', tag: 'wokwi-pushbutton', defaults: { color: 'red' }, sideways: all,
    hint: 'One side to a pin, the other to GND. Use pinMode(pin, INPUT_PULLUP).' },
  { type: 'pot', label: 'Potentiometer', short: 'Pot', group: 'Input', tag: 'wokwi-potentiometer', defaults: { value: 512 }, sideways: none,
    hint: 'VCC to 5V, GND to GND, SIG to A0. Read it with analogRead(A0).' },
  { type: 'sonar', label: 'Distance sensor', short: 'HC-SR04', group: 'Input', tag: 'wokwi-hc-sr04', defaults: { cm: 100 }, sideways: none,
    hint: 'VCC to 5V, GND to GND, TRIG and ECHO to two pins. Set the distance in the panel.' },
  { type: 'resistor', label: 'Resistor', short: 'Resistor', group: 'Passive', tag: 'wokwi-resistor', defaults: { value: 220 }, sideways: all,
    hint: 'Goes in series with an LED, or pulls a pin up or down.' },
  { type: 'uno', label: 'Arduino Uno', short: 'Uno', group: 'Board', tag: 'wokwi-arduino-uno', defaults: {}, sideways: none, hint: '' },
]

export const PART: Record<PartType, PartDef> = Object.fromEntries(PARTS.map((p) => [p.type, p])) as Record<PartType, PartDef>

/** Our own motor driver drawing: a small board with four pins and a motor beside it. */
export const MOTOR_SIZE = { w: 172, h: 104 }
const MOTOR_PINS: Pin[] = [
  { name: 'IN1', x: 14, y: 104 },
  { name: 'IN2', x: 30, y: 104 },
  { name: 'EN', x: 46, y: 104 },
  { name: 'GND', x: 62, y: 104 },
]

const pinCache = new Map<string, Pin[]>()

/** Pin positions in the part's own pixels, read from the drawing itself. */
export function pinsOf(part: Pick<Part, 'type' | 'attrs'>): Pin[] {
  if (part.type === 'motor') return MOTOR_PINS
  const key = part.type
  const hit = pinCache.get(key)
  if (hit) return hit
  const def = PART[part.type]
  const el = document.createElement(def.tag!) as HTMLElement & { pinInfo: Pin[]; pins?: string }
  if (part.type === 'lcd') el.pins = 'i2c'
  const pins = (el.pinInfo || []).map((p) => ({ name: p.name, x: p.x, y: p.y }))
  pinCache.set(key, pins)
  return pins
}

export function pinPos(part: Part, pin: string): [number, number] | null {
  const p = pinsOf(part).find((q) => q.name === pin)
  return p ? [part.x + p.x, part.y + p.y] : null
}

/** "LED 1", "Uno": how a part is named in the panel and in pin labels. */
export function partName(part: Part, parts: Part[]): string {
  if (part.type === 'uno') return 'Uno'
  const same = parts.filter((p) => p.type === part.type)
  const n = same.indexOf(part) + 1
  return `${PART[part.type].short} ${n}`
}

/** Uno pin name -> Arduino pin number (A0 = 14 ... A5 = 19), or null for power pins. */
export function unoPinNumber(name: string): number | null {
  if (/^\d+$/.test(name)) return Number(name)
  const a = /^A([0-5])(\.2)?$/.exec(name)
  return a ? 14 + Number(a[1]) : null
}
