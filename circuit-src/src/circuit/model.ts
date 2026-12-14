export type PartType =
  | 'uno' | 'led' | 'rgb' | 'buzzer' | 'lcd' | 'servo' | 'motor' | 'button' | 'pot' | 'sonar' | 'resistor'
  | 'stepper' | 'oled' | 'segment' | 'dht' | 'joystick' | 'keypad' | 'ldr' | 'pir'

export type Part = { id: string; type: PartType; x: number; y: number; attrs: Record<string, string | number> }
export type PinRef = { part: string; pin: string }
export type Wire = { id: string; a: PinRef; b: PinRef; points: [number, number][] }
export type Circuit = { parts: Part[]; wires: Wire[] }

export const pinKey = (r: PinRef) => `${r.part}:${r.pin}`

export const BLINK_CIRCUIT: Circuit = {
  parts: [
    { id: 'uno', type: 'uno', x: 40, y: 150, attrs: {} },
    { id: 'r1', type: 'resistor', x: 250, y: 80, attrs: { value: 220 } },
    { id: 'led1', type: 'led', x: 352, y: 30, attrs: { color: 'red' } },
  ],
  wires: [
    { id: 'w1', a: { part: 'uno', pin: '13' }, b: { part: 'r1', pin: '1' }, points: [] },
    { id: 'w2', a: { part: 'r1', pin: '2' }, b: { part: 'led1', pin: 'A' }, points: [] },
    { id: 'w3', a: { part: 'led1', pin: 'C' }, b: { part: 'uno', pin: 'GND.1' }, points: [[367, 128]] },
  ],
}
