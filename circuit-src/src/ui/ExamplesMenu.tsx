import { Menu } from '@base-ui/react/menu'
import { Separator } from '@base-ui/react/separator'
import { toast } from 'sonner'
import { EXAMPLES } from '../circuit/examples'
import { useCircuit } from '../store'
import type { Circuit } from '../circuit/model'

const EMPTY: { title: string; circuit: Circuit; code: string } = {
  title: 'Empty board',
  circuit: { parts: [{ id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} }], wires: [] },
  code: 'void setup() {\n  \n}\n\nvoid loop() {\n  \n}\n',
}

function open(title: string, circuit: Circuit, code: string) {
  const before = useCircuit.getState()
  const prev = { circuit: before.circuit, code: before.code, title: before.title }
  before.loadProject(structuredClone(circuit), code, title)
  toast(`Opened “${title}”`, {
    description: 'Your last circuit and code are one click away.',
    action: { label: 'Undo', onClick: () => useCircuit.getState().loadProject(prev.circuit, prev.code, prev.title) },
  })
}

/** Ready-made projects, opened from the top bar. */
export function ExamplesMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger className="text-btn" data-testid="examples">
        Examples
        <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="menu-pos">
          <Menu.Popup className="menu">
            {EXAMPLES.map((ex) => (
              <Menu.Item key={ex.id} className="menu-item" data-example={ex.id} onClick={() => open(ex.title, ex.circuit, ex.code)}>
                <span className="menu-text">
                  <span className="menu-title">{ex.title}</span>
                  <span className="menu-blurb">{ex.blurb}</span>
                </span>
              </Menu.Item>
            ))}
            <Separator className="menu-sep" />
            <Menu.Item className="menu-item" onClick={() => open(EMPTY.title, EMPTY.circuit, EMPTY.code)}>
              <span className="menu-text"><span className="menu-title">Empty board</span><span className="menu-blurb">Just the Uno. Start from nothing.</span></span>
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
