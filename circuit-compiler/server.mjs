// Adem Circuit compile service.
// POST /compile {sketch, files?} -> {ok, hex, log, ms}. Runs arduino-cli for the
// Arduino Uno inside a Vercel container. Stateless: every request gets its own
// temp folder, removed afterwards. The only state is a small in-memory cache.
import http from 'node:http'
import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const FQBN = 'arduino:avr:uno'
const MAX_BYTES = 200_000          // all files together
const MAX_FILES = 12
const TIMEOUT_MS = 45_000
const MAX_PARALLEL = 2
const CACHE_SIZE = 200

const ALLOWED_ORIGINS = [
  /^https:\/\/(www\.)?ademvnion\.com$/,
  /^https:\/\/[a-z0-9-]+\.ademvnion\.workers\.dev$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
]

const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,60}\.(h|hpp|c|cpp|ino)$/
// An include may name a library or a file next to the sketch, never a path
// outside it: no leading slash, no drive letter, no "..".
const BAD_INCLUDE = /#\s*include\s*[<"]\s*([\\/]|[A-Za-z]:|[^>"]*\.\.)/

// Fair use, per visitor (by IP): enough for anyone building a circuit by hand,
// not enough for a script. Cached answers are free. Counts live in this
// instance only, so the real ceiling is a little higher; it still stops floods.
const LIMITS = [
  { windowMs: 60_000, max: 30 },
  { windowMs: 3_600_000, max: 300 },
]
const MAX_WAITING = 24
const hits = new Map()     // ip -> timestamps of real compiles

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return fwd || String(req.headers['x-real-ip'] || '') || req.socket.remoteAddress || 'unknown'
}

/** Seconds to wait before this visitor may compile again, or 0. */
function retryAfter(ip, now = Date.now()) {
  const list = (hits.get(ip) || []).filter((t) => now - t < LIMITS[LIMITS.length - 1].windowMs)
  hits.set(ip, list)
  for (const { windowMs, max } of LIMITS) {
    const inWindow = list.filter((t) => now - t < windowMs)
    if (inWindow.length >= max) return Math.ceil((inWindow[0] + windowMs - now) / 1000)
  }
  return 0
}

setInterval(() => {
  const now = Date.now()
  for (const [ip, list] of hits) if (!list.some((t) => now - t < LIMITS[LIMITS.length - 1].windowMs)) hits.delete(ip)
}, 600_000).unref()

const cache = new Map()   // sha256 -> result
let running = 0
const waiting = []

function cors(req) {
  const origin = req.headers.origin || ''
  const ok = ALLOWED_ORIGINS.some((r) => r.test(origin))
  return ok
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Expose-Headers': 'Retry-After',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' }
}

function send(res, status, body, headers) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers })
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > MAX_BYTES * 2) {
        reject(Object.assign(new Error('Project too large'), { status: 413 }))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function validate(input) {
  if (!input || typeof input.sketch !== 'string') throw Object.assign(new Error('Missing sketch'), { status: 400 })
  const files = [{ name: 'sketch.ino', content: input.sketch }]
  for (const f of Array.isArray(input.files) ? input.files : []) {
    if (!f || typeof f.name !== 'string' || typeof f.content !== 'string') continue
    if (!FILE_NAME.test(f.name) || f.name === 'sketch.ino') {
      throw Object.assign(new Error(`File name not allowed: ${String(f.name).slice(0, 64)}`), { status: 400 })
    }
    files.push({ name: f.name, content: f.content })
  }
  if (files.length > MAX_FILES) throw Object.assign(new Error(`At most ${MAX_FILES} files`), { status: 400 })
  const total = files.reduce((n, f) => n + Buffer.byteLength(f.content), 0)
  if (total > MAX_BYTES) throw Object.assign(new Error('Project too large (200 KB max)'), { status: 413 })
  for (const f of files) {
    if (BAD_INCLUDE.test(f.content)) {
      throw Object.assign(new Error(`${f.name}: #include may only name a library or a file in this project`), { status: 400 })
    }
  }
  return files
}

function run(cmd, args, timeout) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    const add = (d) => { if (out.length < 60_000) out += d }
    p.stdout.on('data', add)
    p.stderr.on('data', add)
    const t = setTimeout(() => { p.kill('SIGKILL'); out += '\nCompile took too long and was stopped.' }, timeout)
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out }) })
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, out: String(e) }) })
  })
}

async function compile(files) {
  const id = randomUUID()
  const root = join(tmpdir(), 'ac-' + id)
  const dir = join(root, 'sketch')
  const outDir = join(root, 'out')
  try {
    await mkdir(dir, { recursive: true })
    for (const f of files) await writeFile(join(dir, f.name), f.content)
    const started = Date.now()
    const r = await run('arduino-cli', ['compile', '--fqbn', FQBN, '--output-dir', outDir,
      '--build-path', join(root, 'build'), '--warnings', 'default', '--no-color', dir], TIMEOUT_MS)
    const ms = Date.now() - started
    // Show paths the way the user sees them: "sketch.ino:5:3: error ..."
    // and without the tool's footer (library/platform tables, "Error during build").
    const log = r.out.split(dir + '/').join('').split(root).join('')
      .replace(/\n(Used (library|platform)[\s\S]*|Error during build:.*)$/m, '')
      .trim()
    if (r.code !== 0) return { ok: false, log, ms }
    const hex = await readFile(join(outDir, 'sketch.ino.hex'), 'utf8')
    return { ok: true, hex, log, ms }
  } finally {
    rm(root, { recursive: true, force: true }).catch(() => {})
  }
}

async function withSlot(fn) {
  if (running >= MAX_PARALLEL) await new Promise((r) => waiting.push(r))
  running++
  try { return await fn() } finally { running--; waiting.shift()?.() }
}

const server = http.createServer(async (req, res) => {
  const h = cors(req)
  const url = new URL(req.url, 'http://x')
  if (req.method === 'OPTIONS') { res.writeHead(204, h); return res.end() }
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    return send(res, 200, { ok: true, service: 'adem-circuit-compile', board: FQBN }, h)
  }
  if (req.method !== 'POST' || url.pathname !== '/compile') return send(res, 404, { ok: false, error: 'Not found' }, h)
  try {
    const files = validate(JSON.parse(await readBody(req)))
    const key = createHash('sha256').update(JSON.stringify(files)).digest('hex')
    if (cache.has(key)) return send(res, 200, { ...cache.get(key), cached: true }, h)
    const ip = clientIp(req)
    const wait = retryAfter(ip)
    if (wait > 0) {
      return send(res, 429, { ok: false, error: `Too many runs in a row. Try again in ${wait} s.`, retryAfter: wait }, { ...h, 'Retry-After': String(wait) })
    }
    if (waiting.length >= MAX_WAITING) {
      return send(res, 503, { ok: false, error: 'The compiler is busy right now. Try again in a few seconds.', retryAfter: 5 }, { ...h, 'Retry-After': '5' })
    }
    hits.get(ip).push(Date.now())
    const result = await withSlot(() => compile(files))
    if (result.ok) {
      cache.set(key, result)
      if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
    }
    return send(res, 200, result, h)
  } catch (e) {
    const status = e.status || (e instanceof SyntaxError ? 400 : 500)
    return send(res, status, { ok: false, error: status === 500 ? 'Compile service error' : e.message }, h)
  }
})

// `node server.mjs --warm` compiles Blink once while the image is built, so the
// Arduino core is already in the build cache when real requests arrive.
if (process.argv.includes('--warm')) {
  const r = await compile([{ name: 'sketch.ino', content:
    'void setup(){pinMode(13,OUTPUT);}\nvoid loop(){digitalWrite(13,HIGH);delay(500);digitalWrite(13,LOW);delay(500);}\n' }])
  console.log(r.ok ? `warm compile ok in ${r.ms} ms` : 'warm compile FAILED\n' + r.log)
  process.exit(r.ok ? 0 : 1)
} else {
  const port = Number(process.env.PORT) || 80
  server.listen(port, () => console.log(`adem-circuit-compile listening on ${port}`))
}
