import { Liveline } from 'liveline'
import { usePlot } from '../sim/plot'

// The first line carries the one accent; any others are greys, told apart by their labels.
const TONES = ['#7dd3fc', '#f4f5f7', '#9aa3b2', '#6b7385', '#c9ced8', '#4a5363']

export function Plotter() {
  const series = usePlot((s) => s.series)
  if (!series.length) {
    return (
      <div className="plot-empty">
        <p>Numbers the sketch prints show up here as lines.</p>
        <code className="num">Serial.println(analogRead(A0));</code>
        <p className="muted">Several at once: <span className="num">Serial.print("a:"); …</span> with commas between.</p>
      </div>
    )
  }
  const common = {
    theme: 'dark' as const, grid: true, fill: false, pulse: false, momentum: false as const,
    badgeVariant: 'minimal' as const, window: 10, scrub: true, lineWidth: 1.5,
  }
  return (
    <div className="plot" data-testid="plot">
      {series.length === 1 ? (
        <Liveline {...common} data={series[0].data} value={series[0].value} color={TONES[0]} />
      ) : (
        <Liveline
          {...common}
          data={series[0].data}
          value={series[0].value}
          series={series.map((s, i) => ({ id: s.id, data: s.data, value: s.value, color: TONES[i % TONES.length], label: s.label }))}
        />
      )}
    </div>
  )
}
