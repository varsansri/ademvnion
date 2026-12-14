// JSX types for the open-source part drawings (@wokwi/elements, MIT).
// Their settings are pushed in as element properties from PartView, so only the tag names are typed here.
import type { DetailedHTMLProps, HTMLAttributes } from 'react'

type El = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'wokwi-arduino-uno': El
      'wokwi-led': El
      'wokwi-rgb-led': El
      'wokwi-buzzer': El
      'wokwi-lcd1602': El
      'wokwi-servo': El
      'wokwi-pushbutton': El
      'wokwi-potentiometer': El
      'wokwi-hc-sr04': El
      'wokwi-resistor': El
    }
  }
}
