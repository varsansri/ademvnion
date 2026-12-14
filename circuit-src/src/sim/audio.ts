// Buzzers play through the speakers: one quiet square wave per sounding buzzer.
let ctx: AudioContext | null = null
const voices = new Map<string, { osc: OscillatorNode; gain: GainNode }>()

/** Call from a click (Run) so the browser allows sound. */
export function unlockAudio() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
}

export function setTone(id: string, freq: number) {
  if (!ctx) return
  const v = voices.get(id)
  if (freq < 20 || freq > 20000) {
    if (v) {
      v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.01)
      v.osc.stop(ctx.currentTime + 0.05)
      voices.delete(id)
    }
    return
  }
  if (v) {
    v.osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.005)
    return
  }
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  gain.gain.value = 0
  gain.gain.setTargetAtTime(0.04, ctx.currentTime, 0.005)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  voices.set(id, { osc, gain })
}

export function silenceAll() {
  for (const id of [...voices.keys()]) setTone(id, 0)
}
