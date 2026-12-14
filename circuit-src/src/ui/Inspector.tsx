import { PART, partName } from '../circuit/parts'
import { useCircuit } from '../store'
import { PartIcon } from './icons'

const LED_COLOURS = ['red', 'green', 'blue', 'yellow', 'orange', 'white']
const BUTTON_COLOURS = ['red', 'green', 'blue', 'yellow', 'black']
const RESISTORS = [220, 330, 470, 1000, 4700, 10000]

/** The light slider is logarithmic: 0-400 -> 1 to 10,000 lux, rounded to two figures. */
function luxOf(v: number) {
  const lux = Math.pow(10, v / 100)
  const mag = Math.pow(10, Math.floor(Math.log10(lux)) - 1)
  return Math.max(1, Math.round(lux / mag) * mag)
}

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

      {part.type === 'oled' && (
        <label className="field">
          <span>I2C address</span>
          <select value={Number(part.attrs.address)} onChange={(e) => setAttr(part.id, 'address', Number(e.target.value))}>
            <option value={0x3c}>0x3C</option>
            <option value={0x3d}>0x3D</option>
          </select>
        </label>
      )}

      {part.type === 'segment' && (
        <>
          <label className="field">
            <span>Type</span>
            <select value={String(part.attrs.common)} onChange={(e) => setAttr(part.id, 'common', e.target.value)}>
              <option value="cathode">Common cathode (COM to GND)</option>
              <option value="anode">Common anode (COM to 5V)</option>
            </select>
          </label>
          <label className="field">
            <span>Colour</span>
            <select value={String(part.attrs.color)} onChange={(e) => setAttr(part.id, 'color', e.target.value)}>
              {['red', 'green', 'blue', 'yellow', 'white'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </>
      )}

      {part.type === 'dht' && (
        <>
          <label className="field">
            <span>Model</span>
            <select value={String(part.attrs.model)} onChange={(e) => setAttr(part.id, 'model', e.target.value)}>
              <option value="DHT22">DHT22</option>
              <option value="DHT11">DHT11</option>
            </select>
          </label>
          <label className="field">
            <span>Temperature <b className="num">{part.attrs.temp} °C</b></span>
            <input type="range" min={part.attrs.model === 'DHT11' ? 0 : -40} max={part.attrs.model === 'DHT11' ? 50 : 80} step={0.5}
              value={Number(part.attrs.temp)} data-testid="dht-temp"
              onPointerDown={() => checkpoint()}
              onChange={(e) => setAttr(part.id, 'temp', Number(e.target.value), false)} />
          </label>
          <label className="field">
            <span>Humidity <b className="num">{part.attrs.hum}%</b></span>
            <input type="range" min={0} max={100} value={Number(part.attrs.hum)} data-testid="dht-hum"
              onPointerDown={() => checkpoint()}
              onChange={(e) => setAttr(part.id, 'hum', Number(e.target.value), false)} />
          </label>
        </>
      )}

      {part.type === 'joystick' && (['x', 'y'] as const).map((axis) => (
        <label className="field" key={axis}>
          <span>{axis === 'x' ? 'Left / right' : 'Down / up'} <b className="num">{part.attrs[axis]}</b></span>
          <input type="range" min={-100} max={100} value={Number(part.attrs[axis] ?? 0)}
            onPointerDown={() => checkpoint()}
            onChange={(e) => setAttr(part.id, axis, Number(e.target.value), false)} />
        </label>
      ))}

      {part.type === 'ldr' && (
        <label className="field">
          <span>Light <b className="num">{part.attrs.lux} lux</b></span>
          <input type="range" min={0} max={400} value={Math.round(Math.log10(Math.max(1, Number(part.attrs.lux))) * 100)} data-testid="ldr-lux"
            onPointerDown={() => checkpoint()}
            onChange={(e) => setAttr(part.id, 'lux', luxOf(Number(e.target.value)), false)} />
        </label>
      )}

      {part.type === 'pir' && (
        <>
          <label className="field">
            <span>Stays on for</span>
            <select value={Number(part.attrs.hold)} onChange={(e) => setAttr(part.id, 'hold', Number(e.target.value))}>
              {[1, 3, 5, 10].map((v) => <option key={v} value={v}>{v} s after motion</option>)}
            </select>
          </label>
          <button className="ghost" onClick={() => useCircuit.getState().motion(part.id)}>Make motion</button>
        </>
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
