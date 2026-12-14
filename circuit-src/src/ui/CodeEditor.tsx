import { useEffect, useRef } from 'react'
import { EditorState, Prec } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, indentOnInput, syntaxHighlighting, HighlightStyle } from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, type Completion } from '@codemirror/autocomplete'
import { searchKeymap } from '@codemirror/search'
import { setDiagnostics, lintGutter } from '@codemirror/lint'
import { cpp } from '@codemirror/lang-cpp'
import { tags as t } from '@lezer/highlight'
import { useCircuit } from '../store'

// One colour, told apart by weight and tone: the Ademvnion rule holds in the code too.
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.modifier], color: '#f4f5f7', fontWeight: '700' },
  { tag: [t.typeName, t.standard(t.typeName)], color: '#f4f5f7' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#8b93a3', fontStyle: 'italic' },
  { tag: [t.string, t.character], color: '#c9ced8' },
  { tag: [t.number, t.bool, t.atom], color: '#c9ced8' },
  { tag: [t.processingInstruction, t.meta], color: '#9aa3b2' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#f4f5f7' },
  { tag: [t.variableName, t.propertyName], color: '#dfe3ea' },
  { tag: [t.operator, t.punctuation, t.bracket], color: '#9aa3b2' },
])

const theme = EditorView.theme(
  {
    '&': { height: '100%', backgroundColor: 'transparent', color: '#f4f5f7', fontSize: '13px' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
    '.cm-content': { padding: '12px 20px 12px 0', caretColor: '#f4f5f7' },
    '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: '#4a5363' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
    '.cm-activeLine': { backgroundColor: '#0f131b' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#9aa3b2' },
    '&.cm-focused': { outline: 'none' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: '#1f2a3a !important' },
    '.cm-cursor': { borderLeftColor: '#f4f5f7' },
    '.cm-matchingBracket': { backgroundColor: 'transparent', outline: '1px solid #4a5363' },
    '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy #f4f5f7', textUnderlineOffset: '3px' },
    '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline dotted #9aa3b2' },
    '.cm-gutter-lint': { width: '12px' },
    // Error = cross, warning = hollow circle: shape, not colour.
    '.cm-lint-marker': { width: '9px', height: '9px' },
    '.cm-lint-marker-error': { content: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.5 1.5l7 7M8.5 1.5l-7 7' stroke='%23f4f5f7' stroke-width='1.4'/%3E%3C/svg%3E")` },
    '.cm-lint-marker-warning': { content: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Ccircle cx='5' cy='5' r='3.5' fill='none' stroke='%239aa3b2' stroke-width='1.2'/%3E%3C/svg%3E")` },
    '.cm-tooltip': { backgroundColor: '#0d0f14', border: '1px solid #262b36', borderRadius: '8px', color: '#f4f5f7' },
    '.cm-tooltip-autocomplete > ul > li': { fontFamily: 'var(--mono)', padding: '2px 8px' },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#1a202b', color: '#f4f5f7' },
    '.cm-completionDetail': { color: '#9aa3b2', fontStyle: 'normal', marginLeft: '8px' },
    '.cm-diagnostic': { fontFamily: 'var(--mono)', fontSize: '12px', borderLeft: '1px solid #f4f5f7' },
    '.cm-panels': { backgroundColor: '#0d0f14', color: '#f4f5f7' },
  },
  { dark: true },
)

/** The Arduino words people type most, offered as they type. */
const ARDUINO: Completion[] = [
  ['pinMode', 'pin, mode'], ['digitalWrite', 'pin, HIGH/LOW'], ['digitalRead', 'pin'], ['analogRead', 'A0-A5'],
  ['analogWrite', 'pin, 0-255'], ['delay', 'ms'], ['delayMicroseconds', 'us'], ['millis', ''], ['micros', ''],
  ['map', 'value, fromLow, fromHigh, toLow, toHigh'], ['constrain', 'value, low, high'], ['tone', 'pin, frequency, ms'],
  ['noTone', 'pin'], ['pulseIn', 'pin, HIGH, timeout'], ['random', 'max'], ['abs', 'x'],
  ['Serial.begin', '9600'], ['Serial.print', 'value'], ['Serial.println', 'value'], ['Serial.available', ''], ['Serial.read', ''],
].map(([label, detail]): Completion => ({ label, detail, type: 'function', apply: detail ? `${label}(` : `${label}()` }))
  .concat(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].map((label): Completion => ({ label, type: 'constant' })))
  .concat(['#include <Servo.h>', '#include <Wire.h>', '#include <LiquidCrystal_I2C.h>'].map((label): Completion => ({ label, type: 'keyword' })))
  .concat([{ label: 'setup', type: 'function', apply: 'void setup() {\n  \n}' }, { label: 'loop', type: 'function', apply: 'void loop() {\n  \n}' }] as Completion[])

function arduinoWords(ctx: import('@codemirror/autocomplete').CompletionContext) {
  const word = ctx.matchBefore(/[#\w.]+/)
  if (!word || (word.from === word.to && !ctx.explicit)) return null
  return { from: word.from, options: ARDUINO, validFor: /^[#\w.]*$/ }
}

export function CodeEditor() {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const errors = useCircuit((s) => s.errors)
  const code = useCircuit((s) => s.code)

  useEffect(() => {
    const { setCode } = useCircuit.getState()
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: useCircuit.getState().code,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), drawSelection(),
          history(), indentOnInput(), bracketMatching(), closeBrackets(),
          autocompletion({ override: [arduinoWords], icons: false }),
          cpp(), syntaxHighlighting(highlight), theme, lintGutter(),
          EditorState.tabSize.of(2),
          EditorView.lineWrapping,
          // Ctrl/Cmd Enter runs the sketch instead of inserting a line.
          Prec.highest(keymap.of([{
            key: 'Mod-Enter',
            run: () => { const s = useCircuit.getState(); if (s.status === 'running' || s.status === 'compiling') s.stop(); else s.run(); return true },
          }])),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
          EditorView.updateListener.of((u) => { if (u.docChanged) setCode(u.state.doc.toString()) }),
          EditorView.contentAttributes.of({ 'aria-label': 'Sketch code' }),
        ],
      }),
    })
    view.current = v
    return () => v.destroy()
  }, [])

  // A loaded example replaces the text; typing does not come back through here.
  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== code) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } })
  }, [code])

  // Compile errors and warnings, underlined on their line.
  useEffect(() => {
    const v = view.current
    if (!v) return
    const doc = v.state.doc
    const diagnostics = errors
      .filter((e) => e.line >= 1 && e.line <= doc.lines)
      .map((e) => {
        const line = doc.line(e.line)
        const from = Math.min(line.to, line.from + Math.max(0, e.col - 1))
        const word = /^\w+/.exec(line.text.slice(from - line.from))
        return { from, to: Math.max(from + (word ? word[0].length : 1), from), severity: e.severity, message: e.message }
      })
      .map((d) => ({ ...d, to: Math.min(d.to, doc.length) }))
    v.dispatch(setDiagnostics(v.state, diagnostics))
  }, [errors])

  return <div className="editor" ref={host} data-testid="editor" />
}
