// Messages between the page and the simulator worker.

/** Uno pin numbering: D0-D7 = PORTD, D8-D13 = PORTB0-5, A0-A5 (14-19) = PORTC0-5. */
export type PortName = 'B' | 'C' | 'D'
export const PIN_COUNT = 20

/** What the circuit does to an Arduino pin from outside. */
export type Level = 'high' | 'low' | 'float'

export type Sonar = { trig: number; echo: number; cm: number }
/** DHT11 / DHT22 on one data pin. */
export type Dht = { pin: number; model: 'DHT11' | 'DHT22'; temp: number; hum: number }
/** A 4-coil stepper behind a ULN2003: the Arduino pins on IN1-IN4. */
export type Stepper = { id: string; pins: [number, number, number, number] }

export type Inputs = {
  /** pin -> level; pins not listed float */
  levels: Record<number, Level>
  /** analog channel 0-5 -> volts */
  analog: Record<number, number>
  sonars: Sonar[]
  /** I2C address of the LCD, or null when none is wired */
  lcd: number | null
  /** I2C address of the OLED, or null when none is wired */
  oled: number | null
  dhts: Dht[]
  steppers: Stepper[]
  /** Arduino pins wired straight to each other (a keypad key, a button between two pins):
      an output on one is what the others read. */
  links: number[][]
}

export type OledState = { on: boolean; invert: boolean; buf: Uint8Array }

export type ToWorker =
  | { type: 'start'; hex: string; inputs: Inputs }
  | { type: 'stop' }
  | { type: 'inputs'; inputs: Inputs }

export type LcdState = {
  chars: number[] // 32: row 0 then row 1
  backlight: boolean
  display: boolean
  cursor: boolean
  blink: boolean
  cx: number
  cy: number
}

export type PinStats = {
  /** bit n = pin n is HIGH right now */
  pins: number
  /** bit n = pin n reads HIGH (inputs included), from the PIN registers */
  read: number
  /** share of time each pin was HIGH during the last report (0-1) */
  duty: number[]
  /** last HIGH pulse width per pin, microseconds (servo signal) */
  pulseUs: number[]
  /** rising edges per second per pin (tone frequency) */
  freq: number[]
  /** stepper part id -> how far it has turned, in electrical degrees (90 per full step) */
  steppers?: Record<string, number>
}

export type FromWorker =
  | { type: 'started' }
  | ({ type: 'tick'; cycles: number; serial: string; speed: number; lcd?: LcdState; oled?: OledState } & PinStats)
  | { type: 'stopped' }
  | { type: 'error'; message: string }

export const CLOCK_HZ = 16_000_000

export function pinToPort(pin: number): { port: PortName; bit: number } {
  if (pin < 8) return { port: 'D', bit: pin }
  if (pin < 14) return { port: 'B', bit: pin - 8 }
  return { port: 'C', bit: pin - 14 }
}

export const NO_INPUTS: Inputs = { levels: {}, analog: {}, sonars: [], lcd: null, oled: null, dhts: [], steppers: [], links: [] }
