import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useCircuit } from '../store'
import { cleanTitle, decodeProject, encodeProject, isShareHash, MAX_TITLE, type Project } from '../share'
import { EXAMPLES } from '../circuit/examples'

/** The project name in the top bar: click it to rename. */
export function ProjectTitle() {
  const title = useCircuit((s) => s.title)
  const [draft, setDraft] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (draft !== null) input.current?.select() }, [draft !== null])

  const commit = () => {
    if (draft === null) return
    const next = cleanTitle(draft)
    if (next !== title) useCircuit.getState().setTitle(next)
    setDraft(null)
  }

  if (draft === null) {
    return (
      <button className="project" data-testid="title" title="Rename project" onClick={() => setDraft(title)}>
        {title}
      </button>
    )
  }
  return (
    <input
      ref={input}
      className="project project-input"
      aria-label="Project name"
      value={draft}
      maxLength={MAX_TITLE}
      size={Math.max(8, Math.min(MAX_TITLE, [...draft].length + 1))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit() }
        else if (e.key === 'Escape') { e.preventDefault(); setDraft(null) }
      }}
    />
  )
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Puts the whole project into a link and copies it. */
export function ShareButton() {
  const [busy, setBusy] = useState(false)
  const share = async () => {
    if (busy) return
    setBusy(true)
    const { title, circuit, code } = useCircuit.getState()
    const hash = await encodeProject({ title, circuit, code })
    const url = `${location.origin}${location.pathname}${hash}`
    if (await copyText(url)) {
      toast('Link copied', { description: 'Anyone who opens it gets this circuit and code. Your copy stays yours.' })
    } else {
      history.replaceState(null, '', hash)
      toast('Your link is in the address bar', { description: 'Copy it from there to share this project.' })
    }
    setBusy(false)
  }
  return (
    <button className="text-btn share-btn" onClick={share} disabled={busy} data-testid="share" aria-label="Share a link to this project">
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d="M5 7 9.5 2.5M6.5 2.5h3v3M9.5 7.5v2h-7v-7h2" fill="none" stroke="currentColor" strokeWidth="1.1" />
      </svg>
      <span className="btn-label">Share</span>
    </button>
  )
}

/** Opens a project from a shared link once, then clears the link so a reload keeps your edits. */
export function useOpenSharedLink() {
  useEffect(() => {
    const open = async () => {
      // "#ex=servo-sweep" opens a ready-made example (the landing page links these).
      const ex = /^#ex=([a-z0-9-]{1,40})$/.exec(location.hash)
      if (!ex && !isShareHash(location.hash)) return
      const hash = location.hash
      history.replaceState(null, '', location.pathname + location.search)
      const found = ex ? EXAMPLES.find((e) => e.id === ex[1]) : undefined
      const project: Project | null = ex
        ? (found ? { title: found.title, circuit: structuredClone(found.circuit), code: found.code } : null)
        : await decodeProject(hash)
      if (!project) {
        toast('That link could not be opened', { description: 'It may have been cut short when it was copied. Your own project is still here.' })
        return
      }
      const before = useCircuit.getState()
      const prev = { circuit: before.circuit, code: before.code, title: before.title }
      before.loadProject(project.circuit, project.code, project.title)
      toast(`Opened “${project.title}”`, {
        description: ex ? 'A ready-made example. Press Run to start it. Your own project is one click away.' : 'From a shared link. Your own project is one click away.',
        action: { label: 'Undo', onClick: () => useCircuit.getState().loadProject(prev.circuit, prev.code, prev.title) },
      })
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
}
