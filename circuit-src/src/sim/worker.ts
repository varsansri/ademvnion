// Runs the ATmega328P (Arduino Uno) in real time, off the main thread.
import {
  CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config,
  AVRIOPort, portBConfig, portCConfig, portDConfig, AVRUSART, usart0Config, PinState,
} from 'avr8js'
import { loadHex } from './hex'
import { CLOCK_HZ, pinToPort, type FromWorker, type PinChange, type ToWorker } from './protocol'

const FLASH_BYTES = 0x8000
const SLICE_MS = 10
const MAX_BEHIND_MS = 100

type Machine = {
  cpu: CPU
  ports: Record<'B' | 'C' | 'D', AVRIOPort>
  pins: number // bit n = pin n is HIGH, n = 0..19
  changes: PinChange[]
  serial: string
  wallStart: number
  cycleStart: number
}

let m: Machine | null = null
let timer: ReturnType<typeof setTimeout> | null = null

const post = (msg: FromWorker) => (self as unknown as Worker).postMessage(msg)

function build(hex: string): Machine {
  const flash = new Uint16Array(FLASH_BYTES / 2)
  loadHex(hex, new Uint8Array(flash.buffer))
  const cpu = new CPU(flash)
  new AVRTimer(cpu, timer0Config)
  new AVRTimer(cpu, timer1Config)
  new AVRTimer(cpu, timer2Config)
  const ports = {
    B: new AVRIOPort(cpu, portBConfig),
    C: new AVRIOPort(cpu, portCConfig),
    D: new AVRIOPort(cpu, portDConfig),
  }
  const usart = new AVRUSART(cpu, usart0Config, CLOCK_HZ)
  const machine: Machine = { cpu, ports, pins: 0, changes: [], serial: '', wallStart: 0, cycleStart: 0 }
  usart.onByteTransmit = (b) => { machine.serial += String.fromCharCode(b) }

  const watch = (name: 'B' | 'C' | 'D', first: number, count: number) => {
    ports[name].addListener(() => {
      for (let bit = 0; bit < count; bit++) {
        const pin = first + bit
        const high = ports[name].pinState(bit) === PinState.High
        const was = (machine.pins >> pin) & 1
        if (high !== !!was) {
          machine.pins ^= 1 << pin
          if (machine.changes.length < 5000) machine.changes.push({ cycle: cpu.cycles, pin, high })
        }
      }
    })
  }
  watch('D', 0, 8)
  watch('B', 8, 6)
  watch('C', 14, 6)
  return machine
}

function slice() {
  if (!m) return
  const now = performance.now()
  let target = m.cycleStart + ((now - m.wallStart) * CLOCK_HZ) / 1000
  // If the tab was asleep or the machine is slow, skip ahead instead of racing to catch up.
  const behindMs = ((target - m.cpu.cycles) / CLOCK_HZ) * 1000
  if (behindMs > MAX_BEHIND_MS) {
    target = m.cpu.cycles + (MAX_BEHIND_MS * CLOCK_HZ) / 1000
    m.cycleStart = target
    m.wallStart = now
  }
  const cpu = m.cpu
  const before = cpu.cycles
  while (cpu.cycles < target) {
    avrInstruction(cpu)
    cpu.tick()
  }
  const ran = cpu.cycles - before
  const spent = performance.now() - now
  post({
    type: 'tick',
    cycles: cpu.cycles,
    pins: m.pins,
    changes: m.changes,
    serial: m.serial,
    speed: spent > 0 ? Math.min(1, ran / CLOCK_HZ / (spent / 1000)) : 1,
  })
  m.changes = []
  m.serial = ''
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
      m = build(msg.hex)
      m.wallStart = performance.now()
      m.cycleStart = 0
      post({ type: 'started' })
      slice()
    } else if (msg.type === 'stop') {
      stop()
      post({ type: 'stopped' })
    } else if (msg.type === 'input' && m) {
      const { port, bit } = pinToPort(msg.pin)
      m.ports[port].setPin(bit, msg.high)
    }
  } catch (err) {
    stop()
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
