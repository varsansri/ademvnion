// Runs the ATmega328P (Arduino Uno) in real time, off the main thread, plus the
// parts that need cycle-accurate timing: the I2C LCD and the HC-SR04 echo.
import {
  CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config,
  AVRIOPort, portBConfig, portCConfig, portDConfig, AVRUSART, usart0Config, PinState,
  AVRADC, adcConfig, AVRTWI, twiConfig, type TWIEventHandler,
} from 'avr8js'
import { loadHex } from './hex'
import { Lcd1602 } from './lcd'
import {
  CLOCK_HZ, PIN_COUNT, pinToPort, NO_INPUTS,
  type FromWorker, type Inputs, type ToWorker,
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
  inputs: Inputs = NO_INPUTS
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
      connectToSlave: (addr) => twi.completeConnect(addr === this.inputs.lcd),
      writeByte: (v) => { if (this.inputs.lcd !== null) this.lcd.write(v); twi.completeWrite(true) },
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
    })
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
      port.setPin(bit, port.pinState(bit) === PinState.InputPullUp)
    }
    this.settingFloat = false
  }

  setInputs(inputs: Inputs) {
    this.inputs = inputs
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
    }
    this.serial = ''
    return msg
  }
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
