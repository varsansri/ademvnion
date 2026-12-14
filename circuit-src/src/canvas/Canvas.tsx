import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PinRef } from '../circuit/model'
import { PART, partName, pinPos, pinsOf } from '../circuit/parts'
import { buildNets, visualOf } from '../circuit/nets'
import { useCircuit } from '../store'
import { PartView } from './PartView'
import { orthogonal, roundedPath } from './route'
import { Inspector } from '../ui/Inspector'

type P = [number, number]
type View = { x: number; y: number; s: number }
type Drag =
  | { mode: 'part'; id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean }
  | { mode: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }

const MIN_ZOOM = 0.35
const MAX_ZOOM = 3
const GRID = 5
const snap = (v: number) => Math.round(v / GRID) * GRID

const PIN_WORDS: Record<string, string> = { A: 'A, anode +', C: 'C, cathode −', COM: 'COM, common −' }

/** Lets the parts list drop onto the board without knowing its zoom. */

/** Parts the visitor works with while the sketch runs; clicks go to the drawing, not to dragging. */
const LIVE = new Set(['button', 'pot', 'joystick', 'keypad', 'pir'])

export const canvasApi = {
  toWorld: (_cx: number, _cy: number): P | null => null,
  center: (): P => [200, 150],
}

export function Canvas() {
  const circuit = useCircuit((s) => s.circuit)
  const selection = useCircuit((s) => s.selection)
  const status = useCircuit((s) => s.status)
  const stats = useCircuit((s) => s.stats)
  const lcd = useCircuit((s) => s.lcd)
  const oled = useCircuit((s) => s.oled)
  const pressed = useCircuit((s) => s.pressed)
  const fitToken = useCircuit((s) => s.fitToken)
  const running = status === 'running'

  const nets = useMemo(() => buildNets(circuit, pressed), [circuit, pressed])
  const [view, setView] = useState<View>({ x: 24, y: 24, s: 1 })
  const viewRef = useRef(view)
  viewRef.current = view
  const box = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [wiring, setWiring] = useState<{ from: PinRef; points: P[]; cursor: P } | null>(null)
  const [hover, setHover] = useState<{ label: string; pos: P } | null>(null)

  const toWorld = useCallback((cx: number, cy: number): P => {
    const r = box.current!.getBoundingClientRect()
    const v = viewRef.current
    return [(cx - r.left - v.x) / v.s, (cy - r.top - v.y) / v.s]
  }, [])

  useEffect(() => {
    canvasApi.toWorld = (cx, cy) => {
      const r = box.current?.getBoundingClientRect()
      if (!r || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null
      return toWorld(cx, cy)
    }
    canvasApi.center = () => {
      const r = box.current!.getBoundingClientRect()
      return toWorld(r.left + r.width / 2, r.top + r.height / 2)
    }
  }, [toWorld])

  // Frame the whole circuit.
  const fit = useCallback(() => {
    const el = box.current, w = world.current
    if (!el || !w) return
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const node of Array.from(w.querySelectorAll<HTMLElement>('[data-part]'))) {
      x0 = Math.min(x0, node.offsetLeft); y0 = Math.min(y0, node.offsetTop)
      x1 = Math.max(x1, node.offsetLeft + node.offsetWidth); y1 = Math.max(y1, node.offsetTop + node.offsetHeight)
    }
    if (!isFinite(x0)) return
    const pad = 48
    const s = Math.min(1.5, Math.max(MIN_ZOOM, Math.min((el.clientWidth - pad * 2) / (x1 - x0), (el.clientHeight - pad * 2) / (y1 - y0))))
    setView({ s, x: (el.clientWidth - (x1 - x0) * s) / 2 - x0 * s, y: (el.clientHeight - (y1 - y0) * s) / 2 - y0 * s })
  }, [])
  useLayoutEffect(() => {
    const t = setTimeout(fit, 60) // after the drawings have their size
    return () => clearTimeout(t)
  }, [fit, fitToken])

  // Wheel zooms around the pointer.
  useEffect(() => {
    const el = box.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const v = viewRef.current
      const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.s * Math.exp(-e.deltaY * 0.0015)))
      const px = e.clientX - r.left, py = e.clientY - r.top
      setView({ s, x: px - ((px - v.x) / v.s) * s, y: py - ((py - v.y) / v.s) * s })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const zoomBy = (f: number) => {
    const el = box.current!
    const v = viewRef.current
    const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.s * f))
    const px = el.clientWidth / 2, py = el.clientHeight / 2
    setView({ s, x: px - ((px - v.x) / v.s) * s, y: py - ((py - v.y) / v.s) * s })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setWiring(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onPartDown = (e: React.PointerEvent, id: string, type: string) => {
    if (wiring || e.button !== 0) return
    if (running && LIVE.has(type)) return // the drawing handles presses, turns and motion
    e.preventDefault()
    e.stopPropagation()
    const part = circuit.parts.find((p) => p.id === id)!
    useCircuit.getState().select({ kind: 'part', id })
    const [wx, wy] = toWorld(e.clientX, e.clientY)
    drag.current = { mode: 'part', id, dx: wx - part.x, dy: wy - part.y, sx: e.clientX, sy: e.clientY, moved: false }
    box.current!.setPointerCapture(e.pointerId)
  }

  const onPinDown = (e: React.PointerEvent, ref: PinRef) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    if (!wiring) {
      const [wx, wy] = toWorld(e.clientX, e.clientY)
      setWiring({ from: ref, points: [], cursor: [wx, wy] })
      useCircuit.getState().select(null)
      return
    }
    if (wiring.from.part === ref.part && wiring.from.pin === ref.pin) { setWiring(null); return }
    useCircuit.getState().addWire(wiring.from, ref, wiring.points)
    setWiring(null)
  }

  const onBoxDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    if (wiring) {
      const [wx, wy] = toWorld(e.clientX, e.clientY)
      setWiring({ ...wiring, points: [...wiring.points, [snap(wx), snap(wy)]] })
      return
    }
    useCircuit.getState().select(null)
    drag.current = { mode: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false }
    box.current!.setPointerCapture(e.pointerId)
  }

  const onMove = (e: React.PointerEvent) => {
    if (wiring) {
      const [wx, wy] = toWorld(e.clientX, e.clientY)
      setWiring((w) => (w ? { ...w, cursor: [wx, wy] } : w))
    }
    const d = drag.current
    if (!d) return
    const far = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 3
    if (d.mode === 'pan') {
      if (far) d.moved = true
      setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }))
    } else {
      if (!d.moved && !far) return
      if (!d.moved) { d.moved = true; useCircuit.getState().checkpoint() }
      const [wx, wy] = toWorld(e.clientX, e.clientY)
      useCircuit.getState().movePart(d.id, wx - d.dx, wy - d.dy)
    }
  }

  const onUp = () => { drag.current = null }

  // Wires and the pin layer.
  const partById = useMemo(() => new Map(circuit.parts.map((p) => [p.id, p])), [circuit.parts])
  const posOf = (r: PinRef): P | null => {
    const part = partById.get(r.part)
    return part ? pinPos(part, r.pin) : null
  }
  const sideways = (r: PinRef) => {
    const part = partById.get(r.part)
    return part ? PART[part.type].sideways(r.pin) : false
  }

  const wirePaths = circuit.wires.map((w, i) => {
    const a = posOf(w.a), b = posOf(w.b)
    if (!a || !b) return null
    const pts = orthogonal([a, ...w.points, b], sideways(w.a), sideways(w.b), i)
    return { id: w.id, d: roundedPath(pts), a, b }
  })

  let preview: string | null = null
  if (wiring) {
    const a = posOf(wiring.from)
    if (a) preview = roundedPath(orthogonal([a, ...wiring.points, wiring.cursor], sideways(wiring.from)))
  }

  const sel = selection
  return (
    <div
      className={`board-box${wiring ? ' wiring' : ''}`}
      ref={box}
      data-drop="canvas"
      onPointerDown={onBoxDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => { if (wiring) { e.preventDefault(); setWiring(null) } }}
    >
      <div className="world" ref={world} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
        {circuit.parts.map((part) => (
          <div
            key={part.id}
            data-part={part.id}
            className={`part-wrap${sel?.kind === 'part' && sel.id === part.id ? ' sel' : ''}${running && LIVE.has(part.type) ? ' live' : ''}`}
            style={{ left: part.x, top: part.y }}
            onPointerDown={(e) => onPartDown(e, part.id, part.type)}
          >
            <PartView part={part} visual={visualOf(part, nets, stats)} lcd={part.type === 'lcd' ? lcd : null} oled={part.type === 'oled' ? oled : null} running={running} />
            {part.type === 'sonar' && <span className="part-note num">{part.attrs.cm} cm</span>}
            {part.type === 'dht' && <span className="part-note num">{part.attrs.temp} °C · {part.attrs.hum}%</span>}
            {part.type === 'ldr' && <span className="part-note num">{part.attrs.lux} lux</span>}
            {part.type === 'pir' && running && <span className="part-note">{pressed[part.id] ? 'Motion' : 'Click for motion'}</span>}
          </div>
        ))}
        <svg className="layer" aria-hidden="true">
          {wirePaths.map((w) => w && (
            <g key={w.id} className={`wire${sel?.kind === 'wire' && sel.id === w.id ? ' sel' : ''}`}>
              <path
                className="wire-hit"
                d={w.d}
                onPointerDown={(e) => {
                  if (wiring || e.button !== 0) return
                  e.stopPropagation()
                  useCircuit.getState().select({ kind: 'wire', id: w.id })
                }}
              />
              <path className="wire-line" d={w.d} />
              <circle className="wire-end" cx={w.a[0]} cy={w.a[1]} r="2.2" />
              <circle className="wire-end" cx={w.b[0]} cy={w.b[1]} r="2.2" />
            </g>
          ))}
          {preview && <path className="wire-preview" d={preview} />}
          {circuit.parts.map((part) =>
            pinsOf(part).map((pin) => {
              const ref = { part: part.id, pin: pin.name }
              const label = `${partName(part, circuit.parts)} · ${PIN_WORDS[pin.name] && part.type !== 'uno' ? PIN_WORDS[pin.name] : pin.name}`
              return (
                <rect
                  key={`${part.id}:${pin.name}`}
                  className="pin"
                  data-pin={`${part.id}:${pin.name}`}
                  x={part.x + pin.x - 4}
                  y={part.y + pin.y - 4}
                  width="8"
                  height="8"
                  rx="1"
                  onPointerDown={(e) => onPinDown(e, ref)}
                  onPointerEnter={() => setHover({ label, pos: [part.x + pin.x, part.y + pin.y] })}
                  onPointerLeave={() => setHover(null)}
                />
              )
            }),
          )}
        </svg>
      </div>

      {hover && (
        <div className="pin-label num" style={{ left: hover.pos[0] * view.s + view.x + 10, top: hover.pos[1] * view.s + view.y - 30 }}>
          {hover.label}
        </div>
      )}

      <Inspector />

      {wiring && (
        <div className="wiring-hint">Click a pin to connect · click the board to add a bend · Esc to cancel</div>
      )}

      <div className="zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button className="icon-btn" onClick={() => zoomBy(1 / 1.25)} aria-label="Zoom out">−</button>
        <button className="icon-btn zoom-level num" onClick={fit} aria-label="Fit circuit" title="Fit circuit">{Math.round(view.s * 100)}%</button>
        <button className="icon-btn" onClick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
      </div>
    </div>
  )
}
