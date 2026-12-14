import { useEffect, useMemo, useRef } from 'react'
import { unoPinNumber } from '../circuit/parts'
import { currentNets, useCircuit } from '../store'
import { analogSources } from '../circuit/nets'

const SAMPLES = 240 // ~7 s at one sample per report
const ROW = 16

const pinName = (n: number) => (n >= 14 ? `A${n - 14}` : `D${n}`)

/**
 * The live pin strip: every Uno pin the circuit uses, as a scrolling trace.
 * Shape carries the meaning: a full bar is HIGH, a thin line is LOW, a part-height bar is PWM.
 */
export function PinStrip() {
  const circuit = useCircuit((s) => s.circuit)
  const status = useCircuit((s) => s.status)
  const pins = useMemo(() => {
    const set = new Set<number>()
    for (const w of circuit.wires) {
      for (const end of [w.a, w.b]) {
        if (end.part !== 'uno') continue
        const n = unoPinNumber(end.pin)
        if (n !== null) set.add(n)
      }
    }
    return [...set].sort((a, b) => a - b)
  }, [circuit.wires])

  // Pins a knob holds at a voltage: shown as the number analogRead would return, not HIGH/LOW.
  const analog = useMemo(() => analogSources(circuit, currentNets()), [circuit])
  const analogRef = useRef(analog)
  analogRef.current = analog

  const canvas = useRef<HTMLCanvasElement>(null)
  const values = useRef<HTMLDivElement>(null)
  const history = useRef<Map<number, number[]>>(new Map())

  useEffect(() => {
    history.current = new Map(pins.map((p) => [p, []]))
  }, [pins, status === 'compiling'])

  // Not running: the values go back to a dash so nothing stale is shown.
  useEffect(() => {
    if (status === 'running') return
    const el = values.current
    if (el) Array.from(el.children).forEach((child) => { child.textContent = '–' })
  }, [status])

  useEffect(() => {
    let raf = 0
    const draw = () => {
      raf = 0
      const c = canvas.current
      if (!c) return
      const dpr = window.devicePixelRatio || 1
      const w = c.clientWidth, h = c.clientHeight
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
      const g = c.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const step = w / SAMPLES
      pins.forEach((pin, row) => {
        const y0 = row * ROW + ROW - 3 // baseline
        const top = ROW - 6
        const hist = history.current.get(pin) ?? []
        g.fillStyle = '#262b36'
        g.fillRect(0, y0, w, 1)
        g.fillStyle = '#f4f5f7'
        const start = w - hist.length * step
        hist.forEach((v, i) => {
          if (v <= 0.01) return
          const bh = Math.max(1, Math.round(top * Math.min(1, v)))
          g.fillRect(start + i * step, y0 - bh + 1, Math.ceil(step), bh)
        })
      })
    }
    const unsub = useCircuit.subscribe((s, prev) => {
      if (s.stats === prev.stats || !s.stats) return
      const { duty, read, freq, pins: high } = s.stats
      const labels: string[] = []
      for (const pin of pins) {
        // A pin that pulses fast (PWM, servo, tone) shows its duty; any other shows its level now.
        const volts = analogRef.current[pin]
        if (volts !== undefined) {
          const v = Math.min(1, Math.max(0, volts / 5))
          const hist = history.current.get(pin)
          if (hist) { hist.push(v); if (hist.length > SAMPLES) hist.shift() }
          labels.push(String(Math.round(v * 1023)))
          continue
        }
        const pulsing = freq[pin] > 40 && duty[pin] > 0.001 && duty[pin] < 0.999
        const v = pulsing ? duty[pin] : ((high | read) >> pin) & 1
        const hist = history.current.get(pin)
        if (hist) { hist.push(v); if (hist.length > SAMPLES) hist.shift() }
        labels.push(v >= 0.999 ? 'HIGH' : v <= 0.001 ? 'LOW' : `${Math.round(v * 100)}%`)
      }
      const el = values.current
      if (el) Array.from(el.children).forEach((child, i) => { if (child.textContent !== labels[i]) child.textContent = labels[i] })
      if (!raf) raf = requestAnimationFrame(draw)
    })
    draw()
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(draw) })
    if (canvas.current) ro.observe(canvas.current)
    return () => { unsub(); ro.disconnect(); if (raf) cancelAnimationFrame(raf) }
  }, [pins])

  if (!pins.length) return null
  return (
    <div className="strip" aria-label="Pin activity">
      <div className="strip-head">
        <span>Pins</span>
        <span className="strip-key" aria-hidden="true">
          <i className="k-high" /> HIGH <i className="k-pwm" /> PWM <i className="k-low" /> LOW
        </span>
      </div>
      <div className="strip-body">
        <div className="strip-names num">{pins.map((p) => <span key={p}>{pinName(p)}</span>)}</div>
        <canvas ref={canvas} style={{ height: pins.length * ROW }} />
        <div className="strip-values num" ref={values} data-testid="pin-values">{pins.map((p) => <span key={p}>–</span>)}</div>
      </div>
    </div>
  )
}
