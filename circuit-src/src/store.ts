import { create } from 'zustand'
import { compileSketch } from './sim/compile'
import { CLOCK_HZ, type FromWorker, type ToWorker } from './sim/protocol'
import SimWorker from './sim/worker?worker'

export type Status = 'stopped' | 'compiling' | 'running' | 'failed'

const SERIAL_MAX = 20_000

export const BLINK = `// Blink: the LED on pin 13 turns on for half a second, then off.
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("Hello from Adem Circuit");
}

void loop() {
  digitalWrite(13, HIGH);
  Serial.println("on");
  delay(500);
  digitalWrite(13, LOW);
  Serial.println("off");
  delay(500);
}
`

type State = {
  code: string
  status: Status
  /** bit n = Uno pin n is HIGH (D0-D13, A0-A5 as 14-19) */
  pins: number
  seconds: number
  speed: number
  serial: string
  log: string
  setCode: (code: string) => void
  run: () => Promise<void>
  stop: () => void
  input: (pin: number, high: boolean) => void
  clearSerial: () => void
}

let worker: Worker | null = null
let abort: AbortController | null = null

function send(msg: ToWorker) {
  worker?.postMessage(msg)
}

export const useCircuit = create<State>((set, get) => ({
  code: BLINK,
  status: 'stopped',
  pins: 0,
  seconds: 0,
  speed: 1,
  serial: '',
  log: '',

  setCode: (code) => set({ code }),

  run: async () => {
    get().stop()
    abort = new AbortController()
    set({ status: 'compiling', log: '', serial: '', pins: 0, seconds: 0 })
    const result = await compileSketch(get().code, abort.signal)
    if (abort.signal.aborted) return
    if (!result.ok) {
      set({ status: 'failed', log: result.log || result.error || 'Compile failed' })
      return
    }
    set({ log: result.log })
    worker = new SimWorker()
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const msg = e.data
      if (msg.type === 'started') set({ status: 'running' })
      else if (msg.type === 'tick') {
        set((s) => {
          const serial = msg.serial ? (s.serial + msg.serial).slice(-SERIAL_MAX) : s.serial
          return { pins: msg.pins, seconds: msg.cycles / CLOCK_HZ, speed: msg.speed, serial }
        })
      } else if (msg.type === 'error') set({ status: 'failed', log: msg.message })
    }
    send({ type: 'start', hex: result.hex })
  },

  stop: () => {
    abort?.abort()
    abort = null
    send({ type: 'stop' })
    worker?.terminate()
    worker = null
    if (get().status !== 'failed') set({ status: 'stopped' })
  },

  input: (pin, high) => send({ type: 'input', pin, high }),

  clearSerial: () => set({ serial: '' }),
}))

// Tests drive and read the app through this handle.
;(window as unknown as { __circuit: typeof useCircuit }).__circuit = useCircuit
