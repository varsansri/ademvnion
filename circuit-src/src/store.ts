import { create } from 'zustand'
import { BLINK_CIRCUIT, type Circuit, type Part, type PartType, type PinRef, type Wire } from './circuit/model'
import { PART } from './circuit/parts'
import { buildNets, inputsFor, type Nets } from './circuit/nets'
import { compileSketch } from './sim/compile'
import { BLINK_CODE } from './circuit/examples'
import { feedPlot, resetPlot } from './sim/plot'
import { cleanProject } from './share'
import { silenceAll, unlockAudio } from './sim/audio'
import { CLOCK_HZ, type FromWorker, type LcdState, type OledState, type PinStats, type ToWorker } from './sim/protocol'
import SimWorker from './sim/worker?worker'

export type Status = 'stopped' | 'compiling' | 'running' | 'failed'
export type Selection = { kind: 'part' | 'wire'; id: string } | null
export type Diagnostic = { line: number; col: number; severity: 'error' | 'warning'; message: string }

/** "sketch.ino:5:3: error: expected ';'" -> line 5, column 3. */
export function parseDiagnostics(log: string): Diagnostic[] {
  const out: Diagnostic[] = []
  for (const m of log.matchAll(/^sketch\.ino:(\d+):(\d+): (error|warning): (.*)$/gm)) {
    out.push({ line: Number(m[1]), col: Number(m[2]), severity: m[3] as 'error' | 'warning', message: m[4] })
  }
  return out
}

const SERIAL_MAX = 20_000
const SAVE_KEY = 'adem-circuit:v1'
const HISTORY_MAX = 100

export const BLINK = BLINK_CODE

type State = {
  circuit: Circuit
  code: string
  title: string
  selection: Selection
  past: Circuit[]
  future: Circuit[]

  status: Status
  seconds: number
  serial: string
  log: string
  errors: Diagnostic[]
  stats: PinStats | null
  lcd: LcdState | null
  oled: OledState | null
  pressed: Record<string, boolean>
  /** bumps when a whole project is loaded, so the board re-frames it */
  fitToken: number

  setCode: (code: string) => void
  select: (s: Selection) => void
  /** Save the current circuit for undo, before a change. */
  checkpoint: () => void
  addPart: (type: PartType, x: number, y: number) => string
  movePart: (id: string, x: number, y: number) => void
  setAttr: (id: string, key: string, value: string | number, record?: boolean) => void
  addWire: (a: PinRef, b: PinRef, points: [number, number][]) => void
  removeSelected: () => void
  undo: () => void
  redo: () => void
  loadProject: (circuit: Circuit, code: string, title?: string) => void
  setTitle: (title: string) => void

  run: () => Promise<void>
  stop: () => void
  press: (id: string, down: boolean) => void
  /** Motion sensor: OUT goes HIGH for the part's hold time (seconds); more motion restarts it. */
  motion: (id: string) => void
  clearSerial: () => void
}

let worker: Worker | null = null
const motionTimers = new Map<string, ReturnType<typeof setTimeout>>()
let abort: AbortController | null = null
const send = (msg: ToWorker) => worker?.postMessage(msg)

function loadSaved(): { circuit: Circuit; code: string; title?: string } | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    return cleanProject(JSON.parse(raw))
  } catch { /* a broken save starts fresh */ }
  return null
}

const saved = loadSaved()

function nextId(parts: Part[], type: PartType) {
  const base = type === 'resistor' ? 'r' : type
  let n = 1
  while (parts.some((p) => p.id === `${base}${n}`)) n++
  return `${base}${n}`
}

export const useCircuit = create<State>((set, get) => ({
  circuit: saved?.circuit ?? BLINK_CIRCUIT,
  code: saved?.code ?? BLINK,
  title: saved?.title ?? 'Blink an LED',
  selection: null,
  past: [],
  future: [],

  status: 'stopped',
  seconds: 0,
  serial: '',
  log: '',
  errors: [],
  stats: null,
  lcd: null,
  oled: null,
  pressed: {},
  fitToken: 0,

  setCode: (code) => set({ code }),
  select: (selection) => set({ selection }),

  checkpoint: () => set((s) => ({ past: [...s.past, s.circuit].slice(-HISTORY_MAX), future: [] })),

  addPart: (type, x, y) => {
    const { circuit } = get()
    const id = nextId(circuit.parts, type)
    get().checkpoint()
    const part: Part = { id, type, x: Math.round(x), y: Math.round(y), attrs: { ...PART[type].defaults } }
    set({ circuit: { ...circuit, parts: [...circuit.parts, part] }, selection: { kind: 'part', id } })
    return id
  },

  movePart: (id, x, y) =>
    set((s) => ({
      circuit: { ...s.circuit, parts: s.circuit.parts.map((p) => (p.id === id ? { ...p, x: Math.round(x), y: Math.round(y) } : p)) },
    })),

  setAttr: (id, key, value, record = true) => {
    if (record) get().checkpoint()
    set((s) => ({
      circuit: { ...s.circuit, parts: s.circuit.parts.map((p) => (p.id === id ? { ...p, attrs: { ...p.attrs, [key]: value } } : p)) },
    }))
  },

  addWire: (a, b, points) => {
    if (a.part === b.part && a.pin === b.pin) return
    const { circuit } = get()
    const dup = circuit.wires.some(
      (w) => (w.a.part === a.part && w.a.pin === a.pin && w.b.part === b.part && w.b.pin === b.pin) ||
             (w.a.part === b.part && w.a.pin === b.pin && w.b.part === a.part && w.b.pin === a.pin),
    )
    if (dup) return
    get().checkpoint()
    let n = circuit.wires.length + 1
    while (circuit.wires.some((w) => w.id === `w${n}`)) n++
    const wire: Wire = { id: `w${n}`, a, b, points }
    set({ circuit: { ...circuit, wires: [...circuit.wires, wire] }, selection: { kind: 'wire', id: wire.id } })
  },

  removeSelected: () => {
    const { selection, circuit } = get()
    if (!selection) return
    if (selection.kind === 'part' && selection.id === 'uno') return
    get().checkpoint()
    if (selection.kind === 'wire') {
      set({ circuit: { ...circuit, wires: circuit.wires.filter((w) => w.id !== selection.id) }, selection: null })
    } else {
      set({
        circuit: {
          parts: circuit.parts.filter((p) => p.id !== selection.id),
          wires: circuit.wires.filter((w) => w.a.part !== selection.id && w.b.part !== selection.id),
        },
        selection: null,
      })
    }
  },

  undo: () => {
    const { past, circuit, future } = get()
    if (!past.length) return
    set({ circuit: past[past.length - 1], past: past.slice(0, -1), future: [circuit, ...future], selection: null })
  },

  redo: () => {
    const { past, circuit, future } = get()
    if (!future.length) return
    set({ circuit: future[0], future: future.slice(1), past: [...past, circuit], selection: null })
  },

  setTitle: (title) => set({ title }),

  loadProject: (circuit, code, title) => {
    get().stop()
    get().checkpoint()
    resetPlot()
    set((s) => ({ circuit, code, title: title ?? s.title, selection: null, serial: '', log: '', errors: [], status: 'stopped', fitToken: s.fitToken + 1 }))
  },

  run: async () => {
    get().stop()
    unlockAudio()
    abort = new AbortController()
    resetPlot()
    set({ status: 'compiling', log: '', errors: [], serial: '', stats: null, lcd: null, oled: null, seconds: 0 })
    const result = await compileSketch(get().code, abort.signal)
    if (abort.signal.aborted) return
    if (!result.ok) {
      const log = result.log || result.error || 'Compile failed'
      set({ status: 'failed', log, errors: parseDiagnostics(log) })
      return
    }
    set({ log: result.log, errors: parseDiagnostics(result.log) })
    worker = new SimWorker()
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const msg = e.data
      if (msg.type === 'started') set({ status: 'running' })
      else if (msg.type === 'tick') {
        if (msg.serial) feedPlot(msg.serial)
        set((s) => ({
          seconds: msg.cycles / CLOCK_HZ,
          stats: { pins: msg.pins, read: msg.read, duty: msg.duty, pulseUs: msg.pulseUs, freq: msg.freq, steppers: msg.steppers },
          serial: msg.serial ? (s.serial + msg.serial).slice(-SERIAL_MAX) : s.serial,
          lcd: msg.lcd ?? s.lcd,
          oled: msg.oled ?? s.oled,
        }))
      } else if (msg.type === 'error') set({ status: 'failed', log: msg.message })
    }
    send({ type: 'start', hex: result.hex, inputs: inputsFor(get().circuit, currentNets(), get().pressed) })
  },

  stop: () => {
    abort?.abort()
    abort = null
    send({ type: 'stop' })
    worker?.terminate()
    worker = null
    silenceAll()
    const status = get().status
    for (const t of motionTimers.values()) clearTimeout(t)
    motionTimers.clear()
    set({ status: status === 'failed' ? 'failed' : 'stopped', stats: null, lcd: null, oled: null, pressed: {} })
  },

  press: (id, down) => set((s) => ({ pressed: { ...s.pressed, [id]: down } })),

  motion: (id) => {
    const part = get().circuit.parts.find((p) => p.id === id)
    if (!part || get().status !== 'running') return
    const hold = Math.max(1, Math.min(60, Number(part.attrs.hold ?? 3)))
    clearTimeout(motionTimers.get(id))
    get().press(id, true)
    motionTimers.set(id, setTimeout(() => { motionTimers.delete(id); get().press(id, false) }, hold * 1000))
  },

  clearSerial: () => set({ serial: '' }),
}))

// Nets are rebuilt only when the wiring or a button changes, not on every pin update.
let netCache: { circuit: Circuit; pressed: Record<string, boolean>; nets: Nets } | null = null
export function currentNets(): Nets {
  const { circuit, pressed } = useCircuit.getState()
  if (!netCache || netCache.circuit !== circuit || netCache.pressed !== pressed) {
    netCache = { circuit, pressed, nets: buildNets(circuit, pressed) }
  }
  return netCache.nets
}

// While running, wiring changes, button presses, the knob and the distance reach the chip at once.
useCircuit.subscribe((s, prev) => {
  if (s.status === 'running' && (s.circuit !== prev.circuit || s.pressed !== prev.pressed)) {
    send({ type: 'inputs', inputs: inputsFor(s.circuit, currentNets(), s.pressed) })
  }
})

// Keep the project in this browser between visits.
let saveTimer: ReturnType<typeof setTimeout> | null = null
useCircuit.subscribe((s, prev) => {
  if (s.circuit === prev.circuit && s.code === prev.code && s.title === prev.title) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ circuit: s.circuit, code: s.code, title: s.title })) } catch { /* storage full or off */ }
  }, 400)
})

// Tests drive and read the app through this handle.
;(window as unknown as { __circuit: typeof useCircuit }).__circuit = useCircuit
