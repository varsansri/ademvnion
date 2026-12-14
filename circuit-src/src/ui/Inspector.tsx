import { PART, partName } from '../circuit/parts'
import { useCircuit } from '../store'
import { PartIcon } from './icons'

const LED_COLOURS = ['red', 'green', 'blue', 'yellow', 'orange', 'white']
const BUTTON_COLOURS = ['red', 'green', 'blue', 'yellow', 'black']
const RESISTORS = [220, 330, 470, 1000, 4700, 10000]

function ohms(v: number) {
  return v >= 1000 ? `${v / 1000} kΩ` : `${v} Ω`
}

/** Settings for the selected part or wire, pinned inside the board's top-left corner. */
export function Inspector() {
  const selection = useCircuit((s) => s.selection)
  const circuit = useCircuit((s) => s.circuit)
  const { setAttr, removeSelected, checkpoint } = useCircuit.getState()
  if (!selection) return null

  const stop = (e: React.PointerEvent) => e.stopPropagation()

  if (selection.kind === 'wire') {
    const wire = circuit.wires.find((w) => w.id === selection.id)
    if (!wire) return null
    const end = (r: { part: string; pin: string }) => {
      const p = circuit.parts.find((q) => q.id === r.part)
      return p ? `${partName(p, circuit.parts)} · ${r.pin}` : r.pin
    }
    return (
      <aside className="inspector" onPointerDown={stop} aria-label="Wire">
        <div className="insp-head"><span className="insp-title">Wire</span></div>
        <p className="insp-wire num">{end(wire.a)}<span aria-hidden="true"> → </span>{end(wire.b)}</p>
        <div className="insp-foot">
          <button className="ghost" onClick={removeSelected}>Delete wire</button>
          <span className="key num">Del</span>
        </div>
      </aside>
    )
  }

  const part = circuit.parts.find((p) => p.id === selection.id)
  if (!part) return null
  const def = PART[part.type]

  return (
    <aside className="inspector" onPointerDown={stop} aria-label={`${def.label} settings`}>
      <div className="insp-head">
        <PartIcon type={part.type} />
        <span className="insp-title">{partName(part, circuit.parts)}</span>
        <span className="insp-type">{def.label}</span>
      </div>
      {def.hint && <p className="insp-hint">{def.hint}</p>}

      {(part.type === 'led' || part.type === 'button') && (
        <label className="field">
          <span>Colour</span>
          <select value={String(part.attrs.color)} onChange={(e) => setAttr(part.id, 'color', e.target.value)}>
            {(part.type === 'led' ? LED_COLOURS : BUTTON_COLOURS).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      )}

      {part.type === 'resistor' && (
        <label className="field">
          <span>Resistance</span>
          <select value={Number(part.attrs.value)} onChange={(e) => setAttr(part.id, 'value', Number(e.target.value))}>
            {RESISTORS.map((v) => <option key={v} value={v}>{ohms(v)}</option>)}
          </select>
        </label>
      )}

      {part.type === 'pot' && (
        <label className="field">
          <span>Position <b className="num">{part.attrs.value}</b></span>
          <input type="range" min={0} max={1023} value={Number(part.attrs.value)}
            onPointerDown={() => checkpoint()}
            onChange={(e) => setAttr(part.id, 'value', Number(e.target.value), false)} />
        </label>
      )}

      {part.type === 'sonar' && (
        <label className="field">
          <span>Distance <b className="num">{part.attrs.cm} cm</b></span>
          <input type="range" min={2} max={400} value={Number(part.attrs.cm)} data-testid="sonar-cm"
            onPointerDown={() => checkpoint()}
            onChange={(e) => setAttr(part.id, 'cm', Number(e.target.value), false)} />
        </label>
      )}

      {part.type === 'lcd' && (
        <label className="field">
          <span>I2C address</span>
          <select value={Number(part.attrs.address)} onChange={(e) => setAttr(part.id, 'address', Number(e.target.value))}>
            <option value={0x27}>0x27</option>
            <option value={0x3f}>0x3F</option>
          </select>
        </label>
      )}

      {part.type !== 'uno' && (
        <div className="insp-foot">
          <button className="ghost" onClick={removeSelected}>Delete part</button>
          <span className="key num">Del</span>
        </div>
      )}
    </aside>
  )
}
