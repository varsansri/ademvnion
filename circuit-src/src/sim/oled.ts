// A 128x64 SSD1306 OLED on I2C, as driven by Adafruit_SSD1306 (and other libraries that
// use horizontal or page addressing). Memory: 8 pages of 128 columns, one byte = 8 pixels down.
import type { OledState } from './protocol'

/** How many argument bytes follow each command that takes any. */
const ARGS: Record<number, number> = {
  0x20: 1, 0x21: 2, 0x22: 2, 0x81: 1, 0x8d: 1, 0xa3: 2, 0xa8: 1, 0xd3: 1, 0xd5: 1, 0xd9: 1, 0xda: 1, 0xdb: 1,
  0x26: 6, 0x27: 6, 0x29: 5, 0x2a: 5,
}

export class Ssd1306 {
  private ram = new Uint8Array(1024)
  private mode = 2 // 0 horizontal, 1 vertical, 2 page
  private col = 0
  private page = 0
  private colStart = 0
  private colEnd = 127
  private pageStart = 0
  private pageEnd = 7
  private on = false
  private invert = false
  private cmd: number[] = []
  private need = 0
  /** what the next byte is: a control byte, commands, data, or one of each (Co bit set) */
  private expect: 'ctrl' | 'cmd' | 'data' | 'cmd1' | 'data1' = 'ctrl'
  changed = true

  /** A new I2C transfer to this address starts with a control byte. A command still waiting
      for arguments keeps waiting: Adafruit sends COLUMNADDR's last argument in its own transfer. */
  begin() { this.expect = 'ctrl' }

  write(b: number) {
    switch (this.expect) {
      case 'ctrl': {
        const single = !!(b & 0x80)
        const data = !!(b & 0x40)
        this.expect = data ? (single ? 'data1' : 'data') : (single ? 'cmd1' : 'cmd')
        return
      }
      case 'cmd': return this.command(b)
      case 'cmd1': this.command(b); this.expect = 'ctrl'; return
      case 'data': return this.data(b)
      case 'data1': this.data(b); this.expect = 'ctrl'; return
    }
  }

  private command(b: number) {
    if (this.need > 0) {
      this.cmd.push(b)
      if (--this.need === 0) this.run(this.cmd)
      return
    }
    const n = ARGS[b] ?? 0
    if (n) { this.cmd = [b]; this.need = n; return }
    this.run([b])
  }

  private run([c, a = 0, b = 0]: number[]) {
    this.changed = true
    if (c === 0x20) this.mode = a & 3
    else if (c === 0x21) { this.colStart = a & 127; this.colEnd = b & 127; this.col = this.colStart }
    else if (c === 0x22) { this.pageStart = a & 7; this.pageEnd = b & 7; this.page = this.pageStart }
    else if (c === 0xae || c === 0xaf) this.on = c === 0xaf
    else if (c === 0xa6 || c === 0xa7) this.invert = c === 0xa7
    else if (c >= 0xb0 && c <= 0xb7) this.page = c & 7
    else if (c <= 0x0f) this.col = (this.col & 0xf0) | c
    else if (c <= 0x1f) this.col = ((c & 0x0f) << 4) | (this.col & 0x0f)
  }

  private data(b: number) {
    this.ram[this.page * 128 + (this.col & 127)] = b
    this.changed = true
    if (this.mode === 2) { this.col = (this.col + 1) & 127; return }
    if (this.mode === 0) {
      if (++this.col > this.colEnd) {
        this.col = this.colStart
        if (++this.page > this.pageEnd) this.page = this.pageStart
      }
    } else if (++this.page > this.pageEnd) {
      this.page = this.pageStart
      if (++this.col > this.colEnd) this.col = this.colStart
    }
  }

  state(): OledState {
    this.changed = false
    return { on: this.on, invert: this.invert, buf: this.ram.slice() }
  }
}
