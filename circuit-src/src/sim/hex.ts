// Intel HEX -> flash bytes. Only data (00) and end (01) records matter for the Uno.
export function loadHex(hex: string, target: Uint8Array): number {
  let top = 0
  for (const raw of hex.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line.startsWith(':')) continue
    const count = parseInt(line.slice(1, 3), 16)
    const addr = parseInt(line.slice(3, 7), 16)
    const type = parseInt(line.slice(7, 9), 16)
    if (type === 1) break
    if (type !== 0) continue
    for (let i = 0; i < count; i++) {
      target[addr + i] = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16)
    }
    top = Math.max(top, addr + count)
  }
  return top
}
