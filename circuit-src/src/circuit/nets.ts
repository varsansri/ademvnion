// Turns parts and wires into connected groups ("nets"), then works out what the
// Arduino sees (inputs for the worker) and what each part shows (visuals).
//
// Two strengths of connection: wires and closed buttons join pins firmly; a
// resistor only joins them weakly, so a pull-down resistor does not short a
// pin to GND, and an LED behind a resistor still gets the pin's voltage.
import { pinKey, type Circuit, type Part } from './model'
import { pinsOf, unoPinNumber } from './parts'
import type { Inputs, Level, PinStats } from '../sim/protocol'

export type Net = { id: number; arduino: number[]; gnd: boolean; vcc: boolean; weak: Set<number> }
export type Nets = { netOf: Map<string, number>; nets: Net[] }

class Union {
  parent = new Map<string, string>()
  find(a: string): string {
    let p = this.parent.get(a) ?? a
    if (p !== a) { p = this.find(p); this.parent.set(a, p) }
    return p
  }
  join(a: string, b: string) {
    const x = this.find(a), y = this.find(b)
    if (x !== y) this.parent.set(x, y)
  }
}

export function buildNets(circuit: Circuit, pressed: Record<string, boolean>): Nets {
  const u = new Union()
  const keys: string[] = []
  const weakLinks: [string, string][] = []
  for (const part of circuit.parts) {
    const k = (pin: string) => pinKey({ part: part.id, pin })
    for (const p of pinsOf(part)) { keys.push(k(p.name)); u.find(k(p.name)) }
    if (part.type === 'uno') {
      u.join(k('GND.1'), k('GND.2')); u.join(k('GND.1'), k('GND.3'))
      u.join(k('A4'), k('A4.2')); u.join(k('A5'), k('A5.2'))
    } else if (part.type === 'button') {
      u.join(k('1.l'), k('1.r')); u.join(k('2.l'), k('2.r'))
      if (pressed[part.id]) u.join(k('1.l'), k('2.l'))
    } else if (part.type === 'resistor') {
      weakLinks.push([k('1'), k('2')])
    } else if (part.type === 'joystick') {
      if (pressed[part.id]) u.join(k('SEL'), k('GND'))
    } else if (part.type === 'keypad') {
      // A pressed key joins its row wire to its column wire.
      for (let i = 0; i < 16; i++) if (pressed[`${part.id}:k${i}`]) u.join(k(`R${(i >> 2) + 1}`), k(`C${(i & 3) + 1}`))
    } else if (part.type === 'segment') {
      u.join(k('COM.1'), k('COM.2'))
    }
  }
  for (const w of circuit.wires) u.join(pinKey(w.a), pinKey(w.b))

  const ids = new Map<string, number>()
  const nets: Net[] = []
  const netOf = new Map<string, number>()
  for (const key of keys) {
    const root = u.find(key)
    let id = ids.get(root)
    if (id === undefined) {
      id = nets.length
      ids.set(root, id)
      nets.push({ id, arduino: [], gnd: false, vcc: false, weak: new Set() })
    }
    netOf.set(key, id)
    const [partId, pin] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]
    if (partId === 'uno') {
      const n = nets[id]
      const num = unoPinNumber(pin)
      if (num !== null && !n.arduino.includes(num)) n.arduino.push(num)
      if (pin.startsWith('GND')) n.gnd = true
      if (pin === '5V' || pin === '3.3V') n.vcc = true
    }
  }
  for (const [a, b] of weakLinks) {
    const x = netOf.get(a)!, y = netOf.get(b)!
    if (x !== y) { nets[x].weak.add(y); nets[y].weak.add(x) }
  }
  return { netOf, nets }
}

const netFor = (n: Nets, part: Part, pin: string) => n.netOf.get(pinKey({ part: part.id, pin }))

/** Voltage on a net as 0-1 (1 = 5 V), or null if nothing drives it. Pins count by their duty cycle. */
function driveOf(n: Nets, id: number | undefined, stats: PinStats | null): number | null {
  if (id === undefined) return null
  const strong = (net: Net): number | null => {
    if (net.vcc) return 1
    if (net.gnd) return 0
    if (net.arduino.length && stats) return Math.max(...net.arduino.map((p) => stats.duty[p] ?? 0))
    if (net.arduino.length) return 0
    return null
  }
  const own = strong(n.nets[id])
  if (own !== null) return own
  for (const w of n.nets[id].weak) {
    const v = strong(n.nets[w])
    if (v !== null) return v
  }
  return null
}

/** The one Arduino pin firmly on this net, if any. */
function arduinoPin(n: Nets, id: number | undefined): number | null {
  if (id === undefined) return null
  return n.nets[id].arduino[0] ?? null
}

/** LDR module: the light-dependent resistor against a 10 kΩ resistor. Darker = higher voltage. */
export function ldrVolts(lux: number): number {
  const r = 50_000 * Math.pow(10 / Math.max(0.1, lux), 0.7)
  return (5 * r) / (r + 10_000)
}

const powered = (n: Nets, part: Part, vcc = 'VCC') => driveOf(n, netFor(n, part, vcc), null) === 1 && driveOf(n, netFor(n, part, 'GND'), null) === 0

/** Analog pins (14-19) held at a voltage by a knob, joystick or light sensor: pin -> volts. */
export function analogSources(circuit: Circuit, n: Nets): Record<number, number> {
  const out: Record<number, number> = {}
  const put = (part: Part, pin: string, volts: number) => {
    const p = arduinoPin(n, netFor(n, part, pin))
    if (p !== null && p >= 14) out[p] = volts
  }
  for (const part of circuit.parts) {
    if (part.type === 'pot') {
      const lo = driveOf(n, netFor(n, part, 'GND'), null)
      const hi = driveOf(n, netFor(n, part, 'VCC'), null)
      if (lo === null || hi === null) continue
      put(part, 'SIG', 5 * (lo + (hi - lo) * (Number(part.attrs.value ?? 0) / 1023)))
    } else if (part.type === 'joystick' && powered(n, part)) {
      // Right and up give higher numbers; the middle reads about 512.
      put(part, 'HORZ', 2.5 * (1 + Number(part.attrs.x ?? 0) / 100))
      put(part, 'VERT', 2.5 * (1 + Number(part.attrs.y ?? 0) / 100))
    } else if (part.type === 'ldr' && powered(n, part)) {
      put(part, 'AO', ldrVolts(Number(part.attrs.lux ?? 500)))
    }
  }
  return out
}

/** Pins a part drives HIGH or LOW by itself (motion sensor, light sensor's DO): part pin -> high? */
function drivenPins(part: Part, n: Nets, pressed: Record<string, boolean>): [string, boolean][] {
  if (part.type === 'pir' && powered(n, part)) return [['OUT', !!pressed[part.id]]]
  if (part.type === 'ldr' && powered(n, part)) return [['DO', ldrVolts(Number(part.attrs.lux ?? 500)) > 2.5]]
  return []
}

export function inputsFor(circuit: Circuit, n: Nets, pressed: Record<string, boolean> = {}): Inputs {
  const levels: Record<number, Level> = {}
  for (const net of n.nets) {
    if (!net.arduino.length) continue
    let level: Level = 'float'
    if (net.vcc) level = 'high'
    else if (net.gnd) level = 'low'
    else {
      for (const w of net.weak) {
        const o = n.nets[w]
        if (o.vcc) { level = 'high'; break }
        if (o.gnd) { level = 'low'; break }
      }
    }
    for (const pin of net.arduino) levels[pin] = level
  }
  for (const part of circuit.parts) {
    for (const [pin, high] of drivenPins(part, n, pressed)) {
      const id = netFor(n, part, pin)
      if (id !== undefined) for (const a of n.nets[id].arduino) levels[a] = high ? 'high' : 'low'
    }
  }
  // Arduino pins joined to each other and to nothing else that sets their level.
  const links = n.nets.filter((net) => net.arduino.length > 1 && net.arduino.every((p) => levels[p] === 'float')).map((net) => [...net.arduino])

  const analog: Record<number, number> = {}
  for (let ch = 0; ch < 6; ch++) analog[ch] = levels[14 + ch] === 'high' ? 5 : 0
  for (const [pin, volts] of Object.entries(analogSources(circuit, n))) analog[Number(pin) - 14] = volts

  const sonars: Inputs['sonars'] = []
  const dhts: Inputs['dhts'] = []
  const steppers: Inputs['steppers'] = []
  let lcd: number | null = null
  let oled: number | null = null
  const onI2c = (part: Part, sdaPin: string, sclPin: string) => {
    const sda = netFor(n, part, sdaPin), scl = netFor(n, part, sclPin)
    return sda !== undefined && scl !== undefined && n.nets[sda].arduino.includes(18) && n.nets[scl].arduino.includes(19)
  }
  for (const part of circuit.parts) {
    const on = powered(n, part)
    if (part.type === 'dht' && on) {
      const pin = arduinoPin(n, netFor(n, part, 'SDA'))
      const model = part.attrs.model === 'DHT11' ? 'DHT11' : 'DHT22'
      if (pin !== null) dhts.push({ pin, model, temp: Number(part.attrs.temp ?? 24), hum: Number(part.attrs.hum ?? 40) })
    }
    if (part.type === 'stepper' && on) {
      const pins = ['IN1', 'IN2', 'IN3', 'IN4'].map((p) => arduinoPin(n, netFor(n, part, p)))
      if (pins.every((p) => p !== null)) steppers.push({ id: part.id, pins: pins as [number, number, number, number] })
    }
    if (part.type === 'oled' && (powered(n, part, 'VIN') || powered(n, part, '3V3')) && onI2c(part, 'DATA', 'CLK')) {
      oled = Number(part.attrs.address ?? 0x3c)
    }
    if (part.type === 'sonar' && on) {
      const trig = arduinoPin(n, netFor(n, part, 'TRIG'))
      const echo = arduinoPin(n, netFor(n, part, 'ECHO'))
      if (trig !== null && echo !== null) sonars.push({ trig, echo, cm: Number(part.attrs.cm ?? 100) })
    }
    if (part.type === 'lcd' && on && onI2c(part, 'SDA', 'SCL')) lcd = Number(part.attrs.address ?? 0x27)
  }
  return { levels, analog, sonars, lcd, oled, dhts, steppers, links }
}

export type Visual =
  | { type: 'led'; brightness: number }
  | { type: 'rgb'; r: number; g: number; b: number }
  | { type: 'servo'; angle: number | null }
  | { type: 'buzzer'; freq: number }
  | { type: 'motor'; speed: number }
  | { type: 'stepper'; angle: number }
  | { type: 'segment'; values: number[] }
  | { type: 'ldr'; power: boolean; dark: boolean }
  | { type: 'uno'; led13: boolean }
  | { type: 'none' }

/** What a part looks like right now, given the pins' latest timing. */
export function visualOf(part: Part, n: Nets, stats: PinStats | null): Visual {
  const drive = (pin: string) => driveOf(n, netFor(n, part, pin), stats)
  const across = (plus: string, minus: string) => {
    const a = drive(plus), c = drive(minus)
    return a === null || c === null ? 0 : Math.max(0, a - c)
  }
  switch (part.type) {
    case 'uno':
      return { type: 'uno', led13: !!stats && ((stats.pins >> 13) & 1) === 1 }
    case 'led':
      return { type: 'led', brightness: across('A', 'C') }
    case 'rgb':
      return { type: 'rgb', r: across('R', 'COM'), g: across('G', 'COM'), b: across('B', 'COM') }
    case 'servo': {
      const pin = arduinoPin(n, netFor(n, part, 'PWM'))
      const powered = drive('V+') === 1 && drive('GND') === 0
      const us = pin !== null && stats ? stats.pulseUs[pin] : 0
      if (!powered || us < 400 || us > 2600) return { type: 'servo', angle: null }
      return { type: 'servo', angle: Math.max(0, Math.min(180, ((us - 544) / (2400 - 544)) * 180)) }
    }
    case 'buzzer': {
      const pin = arduinoPin(n, netFor(n, part, '2'))
      const grounded = drive('1') === 0
      return { type: 'buzzer', freq: pin !== null && grounded && stats ? stats.freq[pin] : 0 }
    }
    case 'motor': {
      if (drive('GND') !== 0) return { type: 'motor', speed: 0 }
      const en = drive('EN') ?? 0
      const dir = (drive('IN1') ?? 0) > 0.5 ? 1 : 0
      const rev = (drive('IN2') ?? 0) > 0.5 ? 1 : 0
      return { type: 'motor', speed: en * (dir - rev) }
    }
    case 'stepper':
      // 28BYJ-48: 2048 full steps (90 electrical degrees each) per turn of the shaft.
      return { type: 'stepper', angle: (stats?.steppers?.[part.id] ?? 0) / 512 }
    case 'segment': {
      const anode = part.attrs.common === 'anode'
      const values = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'].map((s) => {
        const v = anode ? across('COM.1', s) : across(s, 'COM.1')
        return v > 0.02 ? 1 : 0
      })
      return { type: 'segment', values }
    }
    case 'ldr': {
      const on = powered(n, part)
      return { type: 'ldr', power: on, dark: on && ldrVolts(Number(part.attrs.lux ?? 500)) > 2.5 }
    }
    default:
      return { type: 'none' }
  }
}
