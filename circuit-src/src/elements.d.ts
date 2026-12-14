// JSX types for the open-source part drawings (@wokwi/elements, MIT).
import type { DetailedHTMLProps, HTMLAttributes } from 'react'

type El<P> = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & P

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'wokwi-arduino-uno': El<{ led13?: boolean; ledPower?: boolean; ledTX?: boolean; ledRX?: boolean }>
      'wokwi-led': El<{ color?: string; value?: boolean; label?: string; brightness?: number }>
    }
  }
}
