import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Toaster } from 'sonner'
import { useCircuit, type Status } from './store'
import { Canvas } from './canvas/Canvas'
import { Palette } from './ui/Palette'
import { CodeEditor } from './ui/CodeEditor'
import { PinStrip } from './ui/PinStrip'
import { ProjectTitle, ShareButton, useOpenSharedLink } from './ui/ProjectBar'

// Loaded after first paint: the menu and chart libraries are large and not needed to see the board.
// After a new release the old file names are gone; a page left open reloads once
// (the project is autosaved) instead of breaking.
function freshImport<T>(load: () => Promise<T>): Promise<T> {
  return load().then((m) => { sessionStorage.removeItem('adem-circuit:reloaded'); return m }, (err) => {
    if (!sessionStorage.getItem('adem-circuit:reloaded')) {
      sessionStorage.setItem('adem-circuit:reloaded', '1')
      location.reload()
      return new Promise<T>(() => {})
    }
    throw err
  })
}
const ExamplesMenu = lazy(() => freshImport(() => import('./ui/ExamplesMenu')).then((m) => ({ default: m.ExamplesMenu })))
const Plotter = lazy(() => freshImport(() => import('./ui/Plotter')).then((m) => ({ default: m.Plotter })))
const ExamplesPlaceholder = () => (
  <button className="text-btn" disabled>
    Examples
    <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
  </button>
)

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

/** Status told apart by shape: hollow square stopped, filled square running, open ring compiling, cross failed. */
function StatusShape({ status }: { status: Status }) {
  return (
    <svg className="status-shape" viewBox="0 0 10 10" aria-hidden="true">
      {status === 'stopped' && <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" />}
      {status === 'running' && <rect x="1" y="1" width="8" height="8" fill="currentColor" />}
      {status === 'compiling' && <path d="M5 1a4 4 0 1 1-4 4" fill="none" stroke="currentColor" strokeWidth="1.3" />}
      {status === 'failed' && <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" strokeWidth="1.3" />}
    </svg>
  )
}

function Mark() {
  // The Adem Circuit mark: a chip outline with one pin lit.
  return (
    <svg className="mark" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="4.5" y="4.5" width="11" height="11" rx="1.5" fill="none" stroke="currentColor" />
      <path d="M8 4.5V2M12 4.5V2M8 18v-2.5M12 18v-2.5M4.5 8H2M4.5 12H2M18 8h-2.5M18 12h-2.5" stroke="currentColor" />
      <rect x="8" y="8" width="4" height="4" fill="var(--accent)" />
    </svg>
  )
}

const typing = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable)
}

export default function App() {
  const [tab, setTab] = useState<'serial' | 'plot'>('serial')
  const status = useCircuit((s) => s.status)
  const seconds = useCircuit((s) => s.seconds)
  const serial = useCircuit((s) => s.serial)
  const log = useCircuit((s) => s.log)
  const canUndo = useCircuit((s) => s.past.length > 0)
  const canRedo = useCircuit((s) => s.future.length > 0)
  const { run, stop, clearSerial, undo, redo, removeSelected, select } = useCircuit.getState()
  const serialRef = useRef<HTMLPreElement>(null)
  const busy = status === 'running' || status === 'compiling'
  useOpenSharedLink()

  // A failed compile shows its message on the Serial tab.
  useEffect(() => { if (status === 'failed') setTab('serial') }, [status])

  useEffect(() => {
    const el = serialRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [serial])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key === 'Enter') {
        e.preventDefault()
        if (busy) stop()
        else run()
        return
      }
      if (typing(e)) return
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSelected() }
      else if (e.key === 'Escape') select(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, run, stop, undo, redo, removeSelected, select])

  return (
    <div className="app">
      <header className="top">
        <a className="exit" href="/arduino-simulator/" aria-label="About Adem Circuit" title="About Adem Circuit">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </a>
        <Mark />
        <h1 className="product">Adem Circuit</h1>
        <span className="sep" aria-hidden="true" />
        <ProjectTitle />
        <span className={`status status-${status}`} data-testid="status">
          <StatusShape status={status} />
          <span className="status-label">{STATUS_TEXT[status]}</span>
          {status === 'running' && <span className="num"> {clock(seconds)}</span>}
        </span>
        <span className="grow" />
        <Suspense fallback={<ExamplesPlaceholder />}><ExamplesMenu /></Suspense>
        <ShareButton />
        <span className="divider" aria-hidden="true" />
        <div className="tools">
          <button className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl Z)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4 3 7l3 3M3 7h6.5a3.5 3.5 0 0 1 0 7H8" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
          </button>
          <button className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl Shift Z)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4 3 3-3 3M13 7H6.5a3.5 3.5 0 0 0 0 7H8" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
          </button>
        </div>
        <span className="divider" aria-hidden="true" />
        <span className="hint">Ctrl Enter</span>
        <button className="primary" data-testid="run" onClick={() => (busy ? stop() : run())}>
          {busy ? 'Stop' : 'Run'}
        </button>
      </header>

      <main className="body">
        <Palette />

        <section className="panel canvas" aria-label="Circuit">
          <div className="board-area"><Canvas /></div>
          <PinStrip />
        </section>

        <section className="panel code" aria-label="Code">
          <div className="panel-head"><span className="tab on">sketch.ino</span></div>
          <CodeEditor />
        </section>

        <section className="panel serial" aria-label="Serial monitor">
          <div className="panel-head">
            <div role="tablist" className="tabs">
              <button role="tab" aria-selected={tab === 'serial'} className={`tab${tab === 'serial' ? ' on' : ''}`} onClick={() => setTab('serial')}>Serial</button>
              <button role="tab" aria-selected={tab === 'plot'} className={`tab${tab === 'plot' ? ' on' : ''}`} onClick={() => setTab('plot')} data-testid="plot-tab">Plotter</button>
            </div>
            <span className="grow" />
            {tab === 'serial' && <button className="ghost" onClick={clearSerial}>Clear</button>}
          </div>
          {status === 'failed' ? (
            <pre className="log failed" data-testid="log">{log}</pre>
          ) : tab === 'plot' ? (
            <Suspense fallback={<div className="plot-empty">Loading the plotter…</div>}><Plotter /></Suspense>
          ) : (
            <pre className="log" ref={serialRef} data-testid="serial">
              {serial || <span className="empty">Press Run. Anything the sketch prints shows here.</span>}
            </pre>
          )}
        </section>
      </main>
      <Toaster
        theme="dark"
        position="top-center"
        offset={56}
        toastOptions={{ className: 'toast', duration: 6000 }}
      />
    </div>
  )
}
