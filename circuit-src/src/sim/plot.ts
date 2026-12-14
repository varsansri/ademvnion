// The Plotter: numbers printed on Serial become live lines, the way the Arduino IDE's
// Serial Plotter reads them. "42", "1 2 3" and "red:255,green:0" all work.
import { create } from 'zustand'

export type PlotPoint = { time: number; value: number }
export type Series = { id: string; label: string; data: PlotPoint[]; value: number }

const MAX_POINTS = 900
const MAX_SERIES = 6

type PlotState = { series: Series[]; version: number }

export const usePlot = create<PlotState>(() => ({ series: [], version: 0 }))

let partial = ''
let pending = false

export function resetPlot() {
  partial = ''
  usePlot.setState({ series: [], version: 0 })
}

/** Parse one line into labelled numbers, or null if it holds none. */
export function parseLine(line: string): { label: string; value: number }[] | null {
  const out: { label: string; value: number }[] = []
  const tokens = line.trim().split(/[\s,;\t]+/).filter(Boolean)
  tokens.forEach((tok, i) => {
    const m = /^([^:]+):(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)$/i.exec(tok)
    if (m) out.push({ label: m[1], value: Number(m[2]) })
    else if (/^-?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(tok)) out.push({ label: `value ${i + 1}`, value: Number(tok) })
  })
  return out.length && out.length === tokens.length ? out : null
}

export function feedPlot(text: string) {
  partial += text
  const lines = partial.split(/\r?\n/)
  partial = lines.pop() ?? ''
  if (partial.length > 500) partial = ''
  if (!lines.length) return
  const now = Date.now() / 1000
  const { series } = usePlot.getState()
  const byId = new Map(series.map((s) => [s.id, s]))
  let changed = false
  lines.forEach((line, i) => {
    const values = parseLine(line)
    if (!values) return
    // spread the lines of one batch a little in time so the chart stays smooth
    const time = now - (lines.length - 1 - i) * 0.004
    values.slice(0, MAX_SERIES).forEach(({ label, value }, k) => {
      const id = label.startsWith('value ') ? `#${k}` : label
      let s = byId.get(id)
      if (!s) { s = { id, label: label.startsWith('value ') && values.length === 1 ? 'value' : label, data: [], value }; byId.set(id, s) }
      s.data.push({ time, value })
      if (s.data.length > MAX_POINTS) s.data.splice(0, s.data.length - MAX_POINTS)
      s.value = value
      changed = true
    })
  })
  if (!changed || pending) return
  pending = true
  requestAnimationFrame(() => {
    pending = false
    usePlot.setState((st) => ({
      series: [...byId.values()].map((s) => ({ ...s, data: s.data.slice() })),
      version: st.version + 1,
    }))
  })
}
