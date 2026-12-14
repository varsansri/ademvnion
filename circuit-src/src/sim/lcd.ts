// A 16x2 character LCD (HD44780) behind a PCF8574 I2C backpack, as driven by
// the LiquidCrystal_I2C library. Backpack bits: P0 RS, P1 RW, P2 EN, P3 backlight, P4-P7 D4-D7.
import type { LcdState } from './protocol'

export class Lcd1602 {
  private ddram = new Uint8Array(128).fill(0x20)
  private ac = 0
  private eightBit = true
  private high: number | null = null
  private increment = true
  private cgMode = false
  private lastEn = false
  private display = false
  private cursor = false
  private blink = false
  private backlight = false
  changed = true

  /** One byte written to the backpack over I2C. */
  write(b: number) {
    const en = !!(b & 0x04)
    const bl = !!(b & 0x08)
    if (bl !== this.backlight) { this.backlight = bl; this.changed = true }
    if (this.lastEn && !en) this.latch(!!(b & 0x01), b >> 4)
    this.lastEn = en
  }

  private latch(rs: boolean, nibble: number) {
    if (this.eightBit) return this.exec(rs, nibble << 4)
    if (this.high === null) { this.high = nibble; return }
    const v = (this.high << 4) | nibble
    this.high = null
    this.exec(rs, v)
  }

  private exec(rs: boolean, v: number) {
    this.changed = true
    if (rs) {
      if (this.cgMode) return // custom characters are not drawn yet
      this.ddram[this.ac] = v
      this.ac = (this.ac + (this.increment ? 1 : 127)) & 0x7f
      return
    }
    if (v & 0x80) { this.ac = v & 0x7f; this.cgMode = false }
    else if (v & 0x40) { this.cgMode = true }
    else if (v & 0x20) { this.eightBit = !!(v & 0x10); this.high = null }
    else if (v & 0x10) {
      if (!(v & 0x08)) this.ac = (this.ac + (v & 0x04 ? 1 : 127)) & 0x7f // cursor shift
    }
    else if (v & 0x08) { this.display = !!(v & 0x04); this.cursor = !!(v & 0x02); this.blink = !!(v & 0x01) }
    else if (v & 0x04) { this.increment = !!(v & 0x02) }
    else if (v & 0x02) { this.ac = 0 }
    else if (v & 0x01) { this.ddram.fill(0x20); this.ac = 0; this.increment = true }
  }

  state(): LcdState {
    this.changed = false
    const chars: number[] = []
    for (let i = 0; i < 16; i++) chars.push(this.ddram[i])
    for (let i = 0; i < 16; i++) chars.push(this.ddram[0x40 + i])
    return {
      chars,
      backlight: this.backlight,
      display: this.display,
      cursor: this.cursor,
      blink: this.blink,
      cx: this.ac & 0x3f,
      cy: this.ac >= 0x40 ? 1 : 0,
    }
  }
}
