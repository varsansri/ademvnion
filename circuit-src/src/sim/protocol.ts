// Messages between the page and the simulator worker.

/** Uno pin numbering: D0-D7 = PORTD, D8-D13 = PORTB0-5, A0-A5 (D14-D19) = PORTC0-5. */
export type PortName = 'B' | 'C' | 'D'

export type ToWorker =
  | { type: 'start'; hex: string }
  | { type: 'stop' }
  | { type: 'input'; pin: number; high: boolean }

export type PinChange = { cycle: number; pin: number; high: boolean }

export type FromWorker =
  | { type: 'started' }
  | { type: 'tick'; cycles: number; pins: number; changes: PinChange[]; serial: string; speed: number }
  | { type: 'stopped' }
  | { type: 'error'; message: string }

export const CLOCK_HZ = 16_000_000

export function pinToPort(pin: number): { port: PortName; bit: number } {
  if (pin < 8) return { port: 'D', bit: pin }
  if (pin < 14) return { port: 'B', bit: pin - 8 }
  return { port: 'C', bit: pin - 14 }
}
