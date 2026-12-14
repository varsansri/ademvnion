// Sends the sketch to the compile service and gets back the board file (.hex).
export const COMPILE_URL = 'https://adem-circuit-compile.vercel.app/compile'

export type CompileResult =
  | { ok: true; hex: string; log: string; ms: number; cached?: boolean }
  | { ok: false; log?: string; error?: string }

export async function compileSketch(sketch: string, signal?: AbortSignal): Promise<CompileResult> {
  try {
    const res = await fetch(COMPILE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sketch }),
      signal,
    })
    const data = await res.json().catch(() => null)
    if (!data) return { ok: false, error: `Compile service answered ${res.status}` }
    return data as CompileResult
  } catch (err) {
    if (signal?.aborted) return { ok: false, error: 'Cancelled' }
    return { ok: false, error: 'Could not reach the compile service. Check your connection and try again.' }
  }
}
