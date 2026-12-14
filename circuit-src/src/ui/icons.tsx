import type { PartType } from '../circuit/model'

/** One-colour glyphs for the parts list, told apart by shape. */
const PATHS: Record<PartType, React.ReactNode> = {
  led: <><path d="M5 9V6a3 3 0 0 1 6 0v3z" /><path d="M4 9h8M6.5 9v5M9.5 9v4" /></>,
  rgb: <><path d="M5 9V6a3 3 0 0 1 6 0v3z" /><path d="M4 9h8M5.5 9v4M7.5 9v5M9.5 9v4M11 9v4" /></>,
  buzzer: <><circle cx="8" cy="7" r="4.5" /><circle cx="8" cy="7" r="1" /><path d="M6.5 11.5V14M9.5 11.5V14" /></>,
  lcd: <><rect x="1.5" y="3.5" width="13" height="9" rx="1" /><rect x="3.5" y="5.5" width="9" height="5" /></>,
  servo: <><rect x="2.5" y="5.5" width="11" height="6" rx="1" /><path d="M5 5.5V3.5h4" /><circle cx="5" cy="3.5" r="1" /></>,
  motor: <><circle cx="10" cy="8" r="4.5" /><path d="M10 5.5v2.5M1.5 4.5h4v7h-4z" /></>,
  button: <><rect x="3.5" y="3.5" width="9" height="9" rx="1" /><circle cx="8" cy="8" r="2.5" /></>,
  pot: <><circle cx="8" cy="7" r="4.5" /><path d="M8 7 10.5 4.5M5 13v1.5M8 12v2.5M11 13v1.5" /></>,
  sonar: <><rect x="1.5" y="4.5" width="13" height="7" rx="1" /><circle cx="5" cy="8" r="2" /><circle cx="11" cy="8" r="2" /></>,
  resistor: <path d="M1 8h3l1-2.5 1.5 5 1.5-5 1.5 5 1.5-5 1 2.5h3" />,
  uno: <><rect x="1.5" y="3.5" width="13" height="9" rx="1" /><path d="M4 3.5v2M6 3.5v2M8 3.5v2M10 3.5v2" /></>,
}

export function PartIcon({ type }: { type: PartType }) {
  return (
    <svg className="part-icon" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round">
      {PATHS[type]}
    </svg>
  )
}
