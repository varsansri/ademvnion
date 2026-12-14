import { memo, useEffect, useRef } from 'react'
import type { Part } from '../circuit/model'
import { MOTOR_SIZE, PART, STEPPER_SIZE } from '../circuit/parts'
import type { Visual } from '../circuit/nets'
import type { LcdState, OledState } from '../sim/protocol'
import { setTone } from '../sim/audio'
import { useCircuit } from '../store'

type Props = {
  part: Part
  visual: Visual
  lcd: LcdState | null
  oled?: OledState | null
  running: boolean
}

const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']

/** The OLED's memory (8 pages of 128 columns, 8 pixels down per byte) painted into the drawing. */
function paintOled(el: HTMLElement & Record<string, unknown>, s: OledState | null, running: boolean) {
  const img = el.imageData as ImageData | undefined
  if (!img) return
  const d = img.data
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 128; x++) {
      let lit = !!s && running && s.on && !!((s.buf[(y >> 3) * 128 + x] >> (y & 7)) & 1)
      if (s?.invert && s.on && running) lit = !lit
      const i = (y * 128 + x) * 4
      d[i] = lit ? 232 : 8; d[i + 1] = lit ? 244 : 10; d[i + 2] = lit ? 255 : 14; d[i + 3] = 255
    }
  }
  ;(el.redraw as () => void)?.()
}

const BLANK = new Uint8Array(32).fill(0x20)

/** One part on the board: the drawing, fed with what the simulation says it should show. */
export const PartView = memo(function PartView({ part, visual, lcd, oled = null, running }: Props) {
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
      case 'segment':
        el.color = String(part.attrs.color ?? 'red')
        if (visual.type === 'segment') el.values = visual.values
        break
      case 'joystick':
        el.xValue = -Number(part.attrs.x ?? 0) / 100 // the drawing counts left as positive
        el.yValue = Number(part.attrs.y ?? 0) / 100
        break
      case 'ldr':
        if (visual.type === 'ldr') { el.ledPower = running && visual.power; el.ledDO = running && visual.dark }
        break
      case 'oled':
        paintOled(el, oled, running)
        break
    }
  }, [part, visual, lcd, oled, running])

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
    if (part.type === 'joystick') {
      const input = () => {
        setAttr(part.id, 'x', Math.round(-Number(el.xValue) * 100), false)
        setAttr(part.id, 'y', Math.round(Number(el.yValue) * 100), false)
      }
      const down = () => press(part.id, true)
      const up = () => press(part.id, false)
      el.addEventListener('input', input)
      el.addEventListener('button-press', down)
      el.addEventListener('button-release', up)
      return () => { el.removeEventListener('input', input); el.removeEventListener('button-press', down); el.removeEventListener('button-release', up) }
    }
    if (part.type === 'keypad') {
      const key = (down: boolean) => (e: Event) => {
        const i = KEYS.indexOf(String((e as CustomEvent<{ key: string }>).detail?.key))
        if (i >= 0) press(`${part.id}:k${i}`, down)
      }
      const down = key(true), up = key(false)
      el.addEventListener('button-press', down)
      el.addEventListener('button-release', up)
      return () => { el.removeEventListener('button-press', down); el.removeEventListener('button-release', up) }
    }
    if (part.type === 'pir') {
      const motion = () => useCircuit.getState().motion(part.id)
      el.addEventListener('pointerdown', motion)
      return () => el.removeEventListener('pointerdown', motion)
    }
  }, [part.id, part.type])

  // The OLED's canvas is created on first render; paint it once it exists.
  useEffect(() => {
    if (part.type !== 'oled') return
    const t = setTimeout(() => ref.current && paintOled(ref.current, oled, running), 50)
    return () => clearTimeout(t)
  }, [part.type]) // eslint-disable-line react-hooks/exhaustive-deps

  if (part.type === 'motor') return <MotorView speed={visual.type === 'motor' ? visual.speed : 0} />
  if (part.type === 'stepper') return <StepperView angle={visual.type === 'stepper' ? visual.angle : 0} />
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

/** Our own drawing: a ULN2003 driver board and a 28BYJ-48 stepper. The shaft mark shows the angle. */
function StepperView({ angle }: { angle: number }) {
  const pins = ['IN1', 'IN2', 'IN3', 'IN4', '+', '−']
  const shown = ((Math.round(angle) % 360) + 360) % 360
  return (
    <svg width={STEPPER_SIZE.w} height={STEPPER_SIZE.h} viewBox={`0 0 ${STEPPER_SIZE.w} ${STEPPER_SIZE.h}`} className="motor" aria-label="Stepper motor with ULN2003 driver">
      <rect x="0.5" y="0.5" width="87" height="99" rx="4" fill="#1d2530" stroke="#3a4352" />
      <rect x="16" y="14" width="56" height="22" rx="2" fill="#0b0e12" stroke="#3a4352" />
      <text x="44" y="29" textAnchor="middle" fontSize="8" fill="#9aa3b2" fontFamily="Space Mono, monospace">ULN2003</text>
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={20 + i * 16} cy="50" r="3.5" fill="#0b0e12" stroke="#6b7385" />)}
      {pins.map((name, i) => (
        <g key={name}>
          <rect x={8 + i * 14} y="86" width="8" height="10" fill="#0b0e12" stroke="#6b7385" />
          <line x1={12 + i * 14} y1="96" x2={12 + i * 14} y2="112" stroke="#9aa3b2" strokeWidth="1.5" />
          <text x={12 + i * 14} y="80" textAnchor="middle" fontSize="7" fill="#9aa3b2" fontFamily="Space Mono, monospace">{name}</text>
        </g>
      ))}
      <path d="M88 44 H106 M88 56 H106" stroke="#6b7385" />
      <circle cx="148" cy="50" r="40" fill="#2a313c" stroke="#4a5363" />
      <circle cx="148" cy="50" r="28" fill="#1d2530" stroke="#4a5363" />
      <g transform={`rotate(${angle} 148 50)`}>
        <rect x="145" y="14" width="6" height="26" rx="2" fill="#c9ced8" />
        <circle cx="148" cy="50" r="6" fill="#c9ced8" />
      </g>
      <text data-testid="stepper-angle" x="148" y="106" textAnchor="middle" fontSize="8" fill="#9aa3b2" fontFamily="Space Mono, monospace">{shown}°</text>
    </svg>
  )
}
