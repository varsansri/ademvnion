import { useEffect, useRef } from 'react'
import { useCircuit, type Status } from './store'

const STATUS_TEXT: Record<Status, string> = {
  stopped: 'Stopped',
  compiling: 'Compiling',
  running: 'Running',
  failed: 'Did not compile',
}

function clock(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

function Mark() {
  // The Adem mark for Circuit: a chip outline with one pin lit.
  return (
    <svg className="mark" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="4.5" y="4.5" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" />
      <path d="M8 4.5V2M12 4.5V2M8 18v-2.5M12 18v-2.5M4.5 8H2M4.5 12H2M18 8h-2.5M18 12h-2.5" stroke="currentColor" />
      <rect x="8" y="8" width="4" height="4" fill="var(--accent)" />
    </svg>
  )
}

export default function App() {
  const { code, status, pins, seconds, serial, log, setCode, run, stop, clearSerial } = useCircuit()
  const serialRef = useRef<HTMLPreElement>(null)
  const pin13 = ((pins >> 13) & 1) === 1
  const busy = status === 'running' || status === 'compiling'

  useEffect(() => {
    const el = serialRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [serial])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (busy) stop()
        else run()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, run, stop])

  return (
    <div className="app">
      <header className="top">
        <a className="exit" href="/" aria-label="Back to Ademvnion">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </a>
        <Mark />
        <span className="product">Adem Circuit</span>
        <span className="sep" aria-hidden="true" />
        <span className="project">Blink</span>
        <span className={`status status-${status}`} data-testid="status">
          <i aria-hidden="true" />
          {STATUS_TEXT[status]}
          {status === 'running' && <span className="num"> {clock(seconds)}</span>}
        </span>
        <span className="grow" />
        <span className="hint">Ctrl Enter</span>
        <button className="primary" data-testid="run" onClick={() => (busy ? stop() : run())}>
          {busy ? 'Stop' : 'Run'}
        </button>
      </header>

      <main className="body">
        <section className="panel code" aria-label="Code">
          <div className="panel-head"><span className="tab on">sketch.ino</span></div>
          <textarea
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label="Sketch code"
          />
        </section>

        <section className="panel canvas" aria-label="Circuit">
          <div className="board">
            <wokwi-arduino-uno led13={pin13} ledPower={status === 'running'} />
            <div className="part">
              <wokwi-led color="red" value={pin13} label="13" data-testid="led13" data-on={pin13 ? '1' : '0'} />
            </div>
          </div>
        </section>

        <section className="panel serial" aria-label="Serial monitor">
          <div className="panel-head">
            <span className="tab on">Serial</span>
            <span className="grow" />
            <button className="ghost" onClick={clearSerial}>Clear</button>
          </div>
          {status === 'failed' ? (
            <pre className="log failed" data-testid="log">{log}</pre>
          ) : (
            <pre className="log" ref={serialRef} data-testid="serial">
              {serial || <span className="empty">Press Run. Anything the sketch prints shows here.</span>}
            </pre>
          )}
        </section>
      </main>
    </div>
  )
}
