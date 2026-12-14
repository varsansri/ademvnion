// A whole project (title, circuit, code) travels inside the link:
// JSON -> deflate -> base64url after "#p=". Nothing is stored on a server.
// Anything that arrives from a link or from storage goes through cleanProject first.
import type { Circuit, Part, PartType, Wire } from './circuit/model'
import { PART } from './circuit/parts'

export type Project = { title: string; circuit: Circuit; code: string }

const MAX_PARTS = 60
const MAX_WIRES = 200
const MAX_CODE = 100_000
export const MAX_TITLE = 60

const b64url = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64url = (s: string): Uint8Array =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0))

/** Runs bytes through a (de)compressor; gives up past `max` bytes so a hostile link cannot eat memory. */
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, max = 2_000_000): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) { await reader.cancel(); throw new Error('too large') }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const c of chunks) { out.set(c, at); at += c.length }
  return out
}

const num = (v: unknown, lo: number, hi: number, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d)
const ID = /^[A-Za-z0-9_-]{1,24}$/
const PIN = /^[A-Za-z0-9_.+-]{1,12}$/

export function cleanTitle(t: unknown): string {
  const s = typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : ''
  return [...s].slice(0, MAX_TITLE).join('') || 'Untitled project'
}

/** Keeps what is valid, drops the rest. Returns null if nothing usable is left. */
export function cleanProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const c = r.circuit as Record<string, unknown> | undefined
  if (!c || !Array.isArray(c.parts) || !Array.isArray(c.wires) || typeof r.code !== 'string') return null

  const parts: Part[] = []
  const ids = new Set<string>()
  for (const p of c.parts.slice(0, MAX_PARTS) as Record<string, unknown>[]) {
    if (!p || typeof p.id !== 'string' || !ID.test(p.id) || ids.has(p.id)) continue
    if (typeof p.type !== 'string' || !(p.type in PART)) continue
    if (p.type === 'uno' ? p.id !== 'uno' : p.id === 'uno') continue
    const attrs: Record<string, string | number> = {}
    if (p.attrs && typeof p.attrs === 'object') {
      for (const [k, v] of Object.entries(p.attrs as Record<string, unknown>).slice(0, 12)) {
        if (!/^[a-z]{1,16}$/i.test(k)) continue
        if (typeof v === 'number' && Number.isFinite(v)) attrs[k] = v
        else if (typeof v === 'string' && v.length <= 40) attrs[k] = v
      }
    }
    ids.add(p.id)
    parts.push({ id: p.id, type: p.type as PartType, x: num(p.x, -5000, 5000), y: num(p.y, -5000, 5000), attrs })
  }
  if (!ids.has('uno')) parts.unshift({ id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} })
  ids.add('uno')

  const wires: Wire[] = []
  const wireIds = new Set<string>()
  for (const w of c.wires.slice(0, MAX_WIRES) as Record<string, unknown>[]) {
    const a = w?.a as Record<string, unknown> | undefined
    const b = w?.b as Record<string, unknown> | undefined
    if (!w || typeof w.id !== 'string' || !ID.test(w.id) || wireIds.has(w.id) || !a || !b) continue
    if (typeof a.part !== 'string' || typeof b.part !== 'string' || !ids.has(a.part) || !ids.has(b.part)) continue
    if (typeof a.pin !== 'string' || typeof b.pin !== 'string' || !PIN.test(a.pin) || !PIN.test(b.pin)) continue
    const points: [number, number][] = Array.isArray(w.points)
      ? (w.points as unknown[]).slice(0, 24).filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length === 2 && pt.every((v) => typeof v === 'number' && Number.isFinite(v)))
          .map(([x, y]) => [num(x, -5000, 5000), num(y, -5000, 5000)])
      : []
    wireIds.add(w.id)
    wires.push({ id: w.id, a: { part: a.part, pin: a.pin }, b: { part: b.part, pin: b.pin }, points })
  }

  return { title: cleanTitle(r.title), circuit: { parts, wires }, code: r.code.slice(0, MAX_CODE) }
}

export async function encodeProject(p: Project): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, title: p.title, circuit: p.circuit, code: p.code }))
  if ('CompressionStream' in globalThis) return '#p=' + b64url(await pipe(json, new CompressionStream('deflate-raw')))
  return '#j=' + b64url(json)
}

export async function decodeProject(hash: string): Promise<Project | null> {
  try {
    const m = /^#(p|j)=([A-Za-z0-9_-]+)$/.exec(hash)
    if (!m || m[2].length > 400_000) return null
    let bytes = unb64url(m[2])
    if (m[1] === 'p') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), 600_000)
    if (bytes.length > 600_000) return null
    return cleanProject(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return null
  }
}

export const isShareHash = (hash: string) => /^#(p|j)=/.test(hash)
