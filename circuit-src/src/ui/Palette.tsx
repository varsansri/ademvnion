import { useRef, useState } from 'react'
import type { PartType } from '../circuit/model'
import { PARTS, type Group } from '../circuit/parts'
import { canvasApi } from '../canvas/Canvas'
import { useCircuit } from '../store'
import { PartIcon } from './icons'

const GROUPS: Group[] = ['Output', 'Input', 'Passive']

/** The parts list. Click adds a part in the middle of the view; drag drops it where you let go. */
export function Palette() {
  const [ghost, setGhost] = useState<{ type: PartType; x: number; y: number } | null>(null)
  const start = useRef<{ type: PartType; x: number; y: number; dragging: boolean } | null>(null)

  const add = (type: PartType, at?: [number, number]) => {
    const [x, y] = at ?? canvasApi.center()
    // A few px of jitter so repeated clicks do not stack parts exactly.
    const n = useCircuit.getState().circuit.parts.length
    useCircuit.getState().addPart(type, x - 30 + (at ? 0 : (n % 5) * 12), y - 30 + (at ? 0 : (n % 5) * 12))
  }

  return (
    <nav className="palette panel" aria-label="Parts">
      <div className="panel-head"><span className="tab on">Parts</span></div>
      <div className="palette-list">
        {GROUPS.map((group) => (
          <section key={group}>
            <h3>{group}</h3>
            {PARTS.filter((p) => p.group === group).map((p) => (
              <button
                key={p.type}
                className="palette-item"
                data-type={p.type}
                title={p.hint}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  start.current = { type: p.type, x: e.clientX, y: e.clientY, dragging: false }
                  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const s = start.current
                  if (!s) return
                  if (!s.dragging && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 4) s.dragging = true
                  if (s.dragging) setGhost({ type: s.type, x: e.clientX, y: e.clientY })
                }}
                onPointerUp={(e) => {
                  const s = start.current
                  start.current = null
                  setGhost(null)
                  if (!s) return
                  if (!s.dragging) return add(s.type)
                  const at = canvasApi.toWorld(e.clientX, e.clientY)
                  if (at) add(s.type, at)
                }}
                onPointerCancel={() => { start.current = null; setGhost(null) }}
              >
                <PartIcon type={p.type} />
                <span className="palette-label">{p.label}</span>
                <svg className="grip" viewBox="0 0 6 10" aria-hidden="true">
                  {[1, 5].map((x) => [1, 5, 9].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.9" fill="currentColor" />))}
                </svg>
              </button>
            ))}
          </section>
        ))}
      </div>
      {ghost && (
        <div className="drag-ghost" style={{ left: ghost.x, top: ghost.y }}>
          <PartIcon type={ghost.type} />
          {PARTS.find((p) => p.type === ghost.type)!.label}
        </div>
      )}
    </nav>
  )
}
