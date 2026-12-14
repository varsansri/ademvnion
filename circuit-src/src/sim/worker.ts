// Runs the ATmega328P (Arduino Uno) in real time, off the main thread, plus the
// parts that need cycle-accurate timing: the I2C LCD and OLED, the HC-SR04 echo,
// the DHT11/DHT22 reply, stepper coils and pins wired straight to each other.
import {
  CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config,
  AVRIOPort, portBConfig, portCConfig, portDConfig, AVRUSART, usart0Config, PinState,
  AVRADC, adcConfig, AVRTWI, twiConfig, type TWIEventHandler,
} from 'avr8js'
import { loadHex } from './hex'
import { Lcd1602 } from './lcd'
import { Ssd1306 } from './oled'
import {
  CLOCK_HZ, PIN_COUNT, pinToPort, NO_INPUTS,
  type Dht, type FromWorker, type Inputs, type ToWorker,
} from './protocol'

const FLASH_BYTES = 0x8000
const SLICE_MS = 8
const REPORT_MS = 30
const MAX_BEHIND_MS = 100
const SILENT_CYCLES = CLOCK_HZ / 20 // no edge for 50 ms = no tone

type Port = 'B' | 'C' | 'D'

class Machine {
  cpu: CPU
  ports: Record<Port, AVRIOPort>
  adc: AVRADC
  twi: AVRTWI
  lcd = new Lcd1602()
  oled = new Ssd1306()
  /** which I2C device the current transfer talks to */
  private target: 'lcd' | 'oled' | null = null
  inputs: Inputs = NO_INPUTS
  /** DHT data pins: when the Arduino started its LOW start pulse, and pins busy replying */
  private dhtLowAt = new Map<number, number>()
  private dhtBusy = new Set<number>()
  /** stepper id -> electrical angle of its coils, and the total turned */
  private stepAngle = new Map<string, number>()
  private stepTotal: Record<string, number> = {}
  private linked = new Set<number>()
  serial = ''
  pins = 0
  riseAt = new Float64Array(PIN_COUNT)
  prevRise = new Float64Array(PIN_COUNT)
  pulse = new Float64Array(PIN_COUNT)
  highAcc = new Float64Array(PIN_COUNT)
  windowStart = 0
  wallStart = 0
  cycleStart = 0
  private settingFloat = false

  constructor(hex: string) {
    const flash = new Uint16Array(FLASH_BYTES / 2)
    loadHex(hex, new Uint8Array(flash.buffer))
    const cpu = (this.cpu = new CPU(flash))
    new AVRTimer(cpu, timer0Config)
    new AVRTimer(cpu, timer1Config)
    new AVRTimer(cpu, timer2Config)
    this.ports = {
      B: new AVRIOPort(cpu, portBConfig),
      C: new AVRIOPort(cpu, portCConfig),
      D: new AVRIOPort(cpu, portDConfig),
    }
    this.adc = new AVRADC(cpu, adcConfig)
    const usart = new AVRUSART(cpu, usart0Config, CLOCK_HZ)
    usart.onByteTransmit = (b) => { this.serial += String.fromCharCode(b) }

    this.twi = new AVRTWI(cpu, twiConfig, CLOCK_HZ)
    const twi = this.twi
    const handler: TWIEventHandler = {
      start: () => twi.completeStart(),
      stop: () => twi.completeStop(),
      connectToSlave: (addr) => {
        this.target = addr === this.inputs.lcd ? 'lcd' : addr === this.inputs.oled ? 'oled' : null
        if (this.target === 'oled') this.oled.begin()
        twi.completeConnect(this.target !== null)
      },
      writeByte: (v) => {
        if (this.target === 'lcd') this.lcd.write(v)
        else if (this.target === 'oled') this.oled.write(v)
        twi.completeWrite(true)
      },
      readByte: () => twi.completeRead(0xff),
    }
    twi.eventHandler = handler

    this.watch('D', 0, 8)
    this.watch('B', 8, 6)
    this.watch('C', 14, 6)
  }

  private watch(name: Port, first: number, count: number) {
    const port = this.ports[name]
    port.addListener(() => {
      const cycle = this.cpu.cycles
      for (let bit = 0; bit < count; bit++) {
        const pin = first + bit
        const high = port.pinState(bit) === PinState.High
        if (high !== !!((this.pins >> pin) & 1)) {
          this.pins ^= 1 << pin
          this.edge(pin, high, cycle)
        }
      }
      this.applyFloats(name, first, count)
      this.applyLinks()
      this.watchDhts(cycle)
      this.watchSteppers()
    })
  }

  /** Pins wired to each other: an output drives the rest; with none, a pull-up wins. */
  applyLinks() {
    if (this.settingFloat) return
    this.settingFloat = true
    for (const group of this.inputs.links) {
      let value: boolean | null = null
      let pullUp = false
      for (const pin of group) {
        const { port, bit } = pinToPort(pin)
        const st = this.ports[port].pinState(bit)
        if (st === PinState.High || st === PinState.Low) { value = st === PinState.High; break }
        if (st === PinState.InputPullUp) pullUp = true
      }
      const level = value ?? pullUp
      for (const pin of group) {
        const { port, bit } = pinToPort(pin)
        this.ports[port].setPin(bit, level)
      }
    }
    this.settingFloat = false
  }

  /** DHT: the Arduino holds the line LOW (start signal), then lets go; the sensor answers. */
  private watchDhts(cycle: number) {
    for (const d of this.inputs.dhts) {
      if (this.dhtBusy.has(d.pin)) continue
      const { port, bit } = pinToPort(d.pin)
      const st = this.ports[port].pinState(bit)
      if (st === PinState.Low) {
        if (!this.dhtLowAt.has(d.pin)) this.dhtLowAt.set(d.pin, cycle)
      } else {
        const at = this.dhtLowAt.get(d.pin)
        this.dhtLowAt.delete(d.pin)
        const isInput = st === PinState.Input || st === PinState.InputPullUp
        if (at !== undefined && isInput && cycle - at >= (CLOCK_HZ / 1e6) * 500) this.dhtReply(d)
      }
    }
  }

  private dhtReply(d: Dht) {
    const bytes = dhtBytes(d)
    // [level, microseconds]: 80 us low + 80 us high, then each bit = 50 us low + 26 or 70 us high.
    const seq: [boolean, number][] = [[false, 80], [true, 80]]
    for (const byte of bytes) for (let i = 7; i >= 0; i--) seq.push([false, 50], [true, (byte >> i) & 1 ? 70 : 26])
    seq.push([false, 50])
    const { port, bit } = pinToPort(d.pin)
    const p = this.ports[port]
    const us = CLOCK_HZ / 1e6
    this.dhtBusy.add(d.pin)
    let i = 0
    const next = () => {
      if (i === seq.length) { p.setPin(bit, true); this.dhtBusy.delete(d.pin); return }
      const [level, len] = seq[i++]
      p.setPin(bit, level)
      this.cpu.addClockEvent(next, len * us)
    }
    this.cpu.addClockEvent(next, 30 * us)
  }

  /** Steppers: coils IN1-IN4 sit at 0, 90, 180 and 270 electrical degrees; follow the angle they make. */
  private watchSteppers() {
    for (const s of this.inputs.steppers) {
      const on = s.pins.map((pin) => (this.pins >> pin) & 1)
      const x = on[0] - on[2], y = on[1] - on[3]
      if (x === 0 && y === 0) continue
      const angle = (Math.atan2(y, x) * 180) / Math.PI
      const last = this.stepAngle.get(s.id)
      this.stepAngle.set(s.id, angle)
      if (last === undefined) { this.stepTotal[s.id] ??= 0; continue }
      let delta = angle - last
      if (delta > 180) delta -= 360
      if (delta < -180) delta += 360
      if (Math.abs(delta) < 179) this.stepTotal[s.id] = (this.stepTotal[s.id] ?? 0) + delta
    }
  }

  private edge(pin: number, high: boolean, cycle: number) {
    if (high) {
      this.prevRise[pin] = this.riseAt[pin]
      this.riseAt[pin] = cycle
    } else {
      this.pulse[pin] = cycle - this.riseAt[pin]
      this.highAcc[pin] += cycle - Math.max(this.riseAt[pin], this.windowStart)
      for (const s of this.inputs.sonars) if (s.trig === pin) this.trigger(s.echo, s.cm, this.pulse[pin])
    }
  }

  /** HC-SR04: a 10 us trigger pulse -> echo goes HIGH for 58 us per cm, after the 40 kHz burst. */
  private trigger(echo: number, cm: number, widthCycles: number) {
    if (widthCycles < (CLOCK_HZ / 1e6) * 9) return
    const { port, bit } = pinToPort(echo)
    const p = this.ports[port]
    const us = Math.max(2, Math.min(400, cm)) * 58
    this.cpu.addClockEvent(() => {
      p.setPin(bit, true)
      this.cpu.addClockEvent(() => p.setPin(bit, false), us * (CLOCK_HZ / 1e6))
    }, 450 * (CLOCK_HZ / 1e6))
  }

  /** Pins nothing drives read as their pull-up says: HIGH with INPUT_PULLUP, LOW otherwise. */
  applyFloats(name: Port, first: number, count: number) {
    if (this.settingFloat) return
    this.settingFloat = true
    const port = this.ports[name]
    for (let bit = 0; bit < count; bit++) {
      const level = this.inputs.levels[first + bit] ?? 'float'
      if (level !== 'float') continue
      if (this.inputs.sonars.some((s) => s.echo === first + bit)) continue
      if (this.linked.has(first + bit)) continue
      if (this.inputs.dhts.some((d) => d.pin === first + bit)) {
        // The sensor's own pull-up holds the line HIGH unless it is replying.
        if (!this.dhtBusy.has(first + bit)) port.setPin(bit, true)
        continue
      }
      port.setPin(bit, port.pinState(bit) === PinState.InputPullUp)
    }
    this.settingFloat = false
  }

  setInputs(inputs: Inputs) {
    this.inputs = inputs
    this.linked = new Set(inputs.links.flat())
    for (let pin = 0; pin < PIN_COUNT; pin++) {
      const level = inputs.levels[pin]
      if (level === 'high' || level === 'low') {
        const { port, bit } = pinToPort(pin)
        this.ports[port].setPin(bit, level === 'high')
      }
    }
    this.applyFloats('D', 0, 8)
    this.applyFloats('B', 8, 6)
    this.applyFloats('C', 14, 6)
    this.applyLinks()
    for (let ch = 0; ch < 6; ch++) this.adc.channelValues[ch] = inputs.analog[ch] ?? 0
  }

  readBits(): number {
    const d = this.cpu.data
    return d[portDConfig.PIN] | (d[portBConfig.PIN] & 0x3f) << 8 | (d[portCConfig.PIN] & 0x3f) << 14
  }

  report(): FromWorker {
    const now = this.cpu.cycles
    const span = Math.max(1, now - this.windowStart)
    const duty: number[] = []
    const pulseUs: number[] = []
    const freq: number[] = []
    for (let pin = 0; pin < PIN_COUNT; pin++) {
      const high = (this.pins >> pin) & 1
      const acc = this.highAcc[pin] + (high ? now - Math.max(this.riseAt[pin], this.windowStart) : 0)
      duty.push(Math.min(1, acc / span))
      pulseUs.push(this.pulse[pin] / (CLOCK_HZ / 1e6))
      const period = this.riseAt[pin] - this.prevRise[pin]
      const live = now - this.riseAt[pin] < SILENT_CYCLES && this.prevRise[pin] > 0
      freq.push(live && period > 0 ? CLOCK_HZ / period : 0)
      this.highAcc[pin] = 0
    }
    this.windowStart = now
    const msg: FromWorker = {
      type: 'tick', cycles: now, serial: this.serial, speed: 1,
      pins: this.pins, read: this.readBits(), duty, pulseUs, freq,
      lcd: this.inputs.lcd !== null && this.lcd.changed ? this.lcd.state() : undefined,
      oled: this.inputs.oled !== null && this.oled.changed ? this.oled.state() : undefined,
      steppers: this.inputs.steppers.length ? { ...this.stepTotal } : undefined,
    }
    this.serial = ''
    return msg
  }
}

/** The 5 bytes a DHT sends: humidity, temperature, checksum. */
function dhtBytes(d: Dht): number[] {
  let b: number[]
  if (d.model === 'DHT11') {
    const t = Math.max(0, Math.min(50, d.temp)), h = Math.max(0, Math.min(100, Math.round(d.hum)))
    b = [h, 0, Math.floor(t), Math.round((t - Math.floor(t)) * 10) % 10]
  } else {
    const h = Math.round(Math.max(0, Math.min(100, d.hum)) * 10)
    const t = Math.round(Math.min(80, Math.max(-40, d.temp)) * 10)
    const tw = t < 0 ? 0x8000 | -t : t
    b = [h >> 8, h & 255, tw >> 8, tw & 255]
  }
  return [...b, (b[0] + b[1] + b[2] + b[3]) & 255]
}

let m: Machine | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let lastReport = 0

const post = (msg: FromWorker) => (self as unknown as Worker).postMessage(msg)

function slice() {
  if (!m) return
  const now = performance.now()
  let target = m.cycleStart + ((now - m.wallStart) * CLOCK_HZ) / 1000
  // If the tab slept or the machine is slow, skip ahead instead of racing to catch up.
  if (((target - m.cpu.cycles) / CLOCK_HZ) * 1000 > MAX_BEHIND_MS) {
    target = m.cpu.cycles + (MAX_BEHIND_MS * CLOCK_HZ) / 1000
    m.cycleStart = target
    m.wallStart = now
  }
  const cpu = m.cpu
  while (cpu.cycles < target) {
    avrInstruction(cpu)
    cpu.tick()
  }
  if (now - lastReport >= REPORT_MS) {
    lastReport = now
    post(m.report())
  }
  timer = setTimeout(slice, SLICE_MS)
}

function stop() {
  if (timer) clearTimeout(timer)
  timer = null
  m = null
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data
  try {
    if (msg.type === 'start') {
      stop()
      m = new Machine(msg.hex)
      m.setInputs(msg.inputs)
      m.wallStart = performance.now()
      m.cycleStart = 0
      post({ type: 'started' })
      slice()
    } else if (msg.type === 'stop') {
      stop()
      post({ type: 'stopped' })
    } else if (msg.type === 'inputs' && m) {
      m.setInputs(msg.inputs)
    }
  } catch (err) {
    stop()
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
