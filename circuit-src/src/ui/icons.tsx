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
  stepper: <><circle cx="10" cy="8" r="4.5" /><path d="M10 8 12 5.5M1.5 4.5h4v7h-4zM2.5 6.5h2M2.5 9.5h2" /></>,
  oled: <><rect x="1.5" y="3.5" width="13" height="10" rx="1" /><path d="M4 7h3M4 10h6M6 3.5V1.5M10 3.5V1.5" /></>,
  segment: <path d="M5.5 2.5h5M11 3v4.5M11 8.5V13M5.5 13.5h5M5 8.5V13M5 3v4.5M5.5 8h5" />,
  joystick: <><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2.5" /></>,
  keypad: <><rect x="2.5" y="1.5" width="11" height="13" rx="1" /><path d="M5 4.5h.01M8 4.5h.01M11 4.5h.01M5 8h.01M8 8h.01M11 8h.01M5 11.5h.01M8 11.5h.01M11 11.5h.01" strokeWidth="2" /></>,
  dht: <><rect x="3.5" y="1.5" width="9" height="10" rx="1" /><path d="M5.5 4h5M5.5 6.5h5M5.5 9h5M5 11.5v3M8 11.5v3M11 11.5v3" /></>,
  ldr: <><circle cx="8" cy="8" r="4" /><path d="M6 6.5c1 0 1 3 2 3s1-3 2-3M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15" /></>,
  pir: <><path d="M3 10a5 5 0 0 1 10 0z" /><path d="M2 10h12M5 10v4M8 10v4M11 10v4" /></>,
  uno: <><rect x="1.5" y="3.5" width="13" height="9" rx="1" /><path d="M4 3.5v2M6 3.5v2M8 3.5v2M10 3.5v2" /></>,
}

export function PartIcon({ type }: { type: PartType }) {
  return (
    <svg className="part-icon" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round">
      {PATHS[type]}
    </svg>
  )
}
