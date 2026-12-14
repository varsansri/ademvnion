import { memo, useEffect, useRef } from 'react'
import type { Part } from '../circuit/model'
import { MOTOR_SIZE, PART } from '../circuit/parts'
import type { Visual } from '../circuit/nets'
import type { LcdState } from '../sim/protocol'
import { setTone } from '../sim/audio'
import { useCircuit } from '../store'

type Props = {
  part: Part
  visual: Visual
  lcd: LcdState | null
  running: boolean
}

const BLANK = new Uint8Array(32).fill(0x20)

/** One part on the board: the drawing, fed with what the simulation says it should show. */
export const PartView = memo(function PartView({ part, visual, lcd, running }: Props) {
  const ref = useRef<HTMLElement & Record<string, unknown>>(null)
  const def = PART[part.type]

  // Push simulation state into the drawing as element properties.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    switch (part.type) {
      case 'uno':
        el.led13 = visual.type === 'uno' && visual.led13
        el.ledPower = running
        break
      case 'led':
        el.color = String(part.attrs.color ?? 'red')
        if (visual.type === 'led') {
          el.value = visual.brightness > 0.02
          el.brightness = Math.max(0.15, visual.brightness)
        }
        break
      case 'rgb':
        if (visual.type === 'rgb') { el.ledRed = visual.r; el.ledGreen = visual.g; el.ledBlue = visual.b }
        break
      case 'servo':
        if (visual.type === 'servo' && visual.angle !== null) el.angle = visual.angle
        break
      case 'buzzer':
        if (visual.type === 'buzzer') el.hasSignal = visual.freq > 0
        break
      case 'lcd': {
        el.pins = 'i2c'
        const on = running && !!lcd
        el.backlight = on && lcd!.backlight
        el.characters = on && lcd!.display ? Uint8Array.from(lcd!.chars) : BLANK
        el.cursor = on && lcd!.cursor
        el.blink = on && lcd!.blink
        el.cursorX = lcd?.cx ?? 0
        el.cursorY = lcd?.cy ?? 0
        break
      }
      case 'button':
        el.color = String(part.attrs.color ?? 'red')
        break
      case 'pot':
        el.value = Number(part.attrs.value ?? 0)
        break
      case 'resistor':
        el.value = String(part.attrs.value ?? 220)
        break
    }
  }, [part, visual, lcd, running])

  // Sound for buzzers.
  const freq = visual.type === 'buzzer' && running ? visual.freq : 0
  useEffect(() => { setTone(part.id, freq) }, [part.id, freq])
  useEffect(() => () => setTone(part.id, 0), [part.id])

  // Buttons and the knob talk back to the circuit.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const { press, setAttr } = useCircuit.getState()
    if (part.type === 'button') {
      const down = () => press(part.id, true)
      const up = () => press(part.id, false)
      el.addEventListener('button-press', down)
      el.addEventListener('button-release', up)
      return () => { el.removeEventListener('button-press', down); el.removeEventListener('button-release', up) }
    }
    if (part.type === 'pot') {
      const input = () => setAttr(part.id, 'value', Math.round(Number(el.value)), false)
      el.addEventListener('input', input)
      return () => el.removeEventListener('input', input)
    }
  }, [part.id, part.type])

  if (part.type === 'motor') return <MotorView speed={visual.type === 'motor' ? visual.speed : 0} />
  const Tag = def.tag as 'wokwi-led'
  return <Tag ref={ref as never} />
})

/** Our own drawing: a motor driver board with a DC motor. The shaft mark turns with speed. */
function MotorView({ speed }: { speed: number }) {
  const shaft = useRef<SVGGElement>(null)
  useEffect(() => {
    let angle = 0
    let last = performance.now()
    let raf = 0
    const step = (t: number) => {
      angle = (angle + speed * 1080 * ((t - last) / 1000)) % 360 // full speed = 3 turns a second
      last = t
      shaft.current?.setAttribute('transform', `rotate(${angle} 128 46)`)
      raf = requestAnimationFrame(step)
    }
    if (speed !== 0) raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [speed])
  const pins = ['IN1', 'IN2', 'EN', 'GND']
  return (
    <svg width={MOTOR_SIZE.w} height={MOTOR_SIZE.h} viewBox={`0 0 ${MOTOR_SIZE.w} ${MOTOR_SIZE.h}`} className="motor" aria-label="DC motor with driver">
      <rect x="0.5" y="0.5" width="75" height="91" rx="4" fill="#1d2530" stroke="#3a4352" />
      <rect x="18" y="16" width="40" height="28" rx="2" fill="#0b0e12" stroke="#3a4352" />
      <text x="38" y="58" textAnchor="middle" fontSize="8" fill="#9aa3b2" fontFamily="Space Mono, monospace">DRIVER</text>
      {pins.map((name, i) => (
        <g key={name}>
          <rect x={10 + i * 16} y="78" width="8" height="10" fill="#0b0e12" stroke="#6b7385" />
          <line x1={14 + i * 16} y1="88" x2={14 + i * 16} y2="104" stroke="#9aa3b2" strokeWidth="1.5" />
          <text x={14 + i * 16} y="72" textAnchor="middle" fontSize="7" fill="#9aa3b2" fontFamily="Space Mono, monospace">{name}</text>
        </g>
      ))}
      <path d="M76 40 H94 M76 52 H94" stroke="#6b7385" />
      <circle cx="128" cy="46" r="34" fill="#2a313c" stroke="#4a5363" />
      <circle cx="128" cy="46" r="24" fill="#1d2530" stroke="#4a5363" />
      <g ref={shaft}>
        <rect x="125" y="14" width="6" height="22" rx="2" fill="#c9ced8" />
        <circle cx="128" cy="46" r="5" fill="#c9ced8" />
      </g>
      <text data-testid="motor-speed" x="128" y="96" textAnchor="middle" fontSize="8" fill="#9aa3b2" fontFamily="Space Mono, monospace">
        {speed === 0 ? 'STOP' : `${speed > 0 ? '+' : '−'}${Math.round(Math.abs(speed) * 100)}%`}
      </text>
    </svg>
  )
}
