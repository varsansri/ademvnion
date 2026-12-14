// Wires are drawn as straight runs at right angles with 6 px rounded corners.
type P = [number, number]

/**
 * Fill in corner points so every run is horizontal or vertical. A wire leaves
 * its first pin and enters its last pin the way each pin faces (sideways or up/down).
 */
export function orthogonal(points: P[], startSideways: boolean, endSideways = startSideways, lane = 0): P[] {
  // Wires that would share a cross run get their own lane, 7 px apart, so they never look joined.
  const shift = ((((lane % 5) + 5) % 5) - 2) * 7
  if (points.length < 2) return points
  const out: P[] = [points[0]]
  let horizontal = startSideways
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = out[out.length - 1]
    const [bx, by] = points[i]
    const last = i === points.length - 1
    if (ax !== bx && ay !== by) {
      if (last && horizontal !== endSideways) {
        // L: leave one way, arrive the other
        out.push(horizontal ? [bx, ay] : [ax, by])
      } else if (last) {
        // both ends face the same way: a Z with the cross run halfway
        if (horizontal) { const mx = Math.round((ax + bx) / 2) + shift; out.push([mx, ay], [mx, by]) }
        else { const my = Math.round((ay + by) / 2) + shift; out.push([ax, my], [bx, my]) }
      } else {
        out.push(horizontal ? [bx, ay] : [ax, by])
      }
    } else {
      horizontal = ay !== by
    }
    out.push([bx, by])
  }
  return dedupe(out)
}

function dedupe(pts: P[]): P[] {
  const out: P[] = []
  for (const p of pts) {
    const last = out[out.length - 1]
    if (last && last[0] === p[0] && last[1] === p[1]) continue
    // drop a middle point that sits on a straight line
    if (out.length >= 2) {
      const a = out[out.length - 2]
      if ((a[0] === last[0] && last[0] === p[0]) || (a[1] === last[1] && last[1] === p[1])) out.pop()
    }
    out.push(p)
  }
  return out
}

/** SVG path through the points with rounded corners. */
export function roundedPath(pts: P[], radius = 6): string {
  if (!pts.length) return ''
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [cx, cy] = pts[i], [nx, ny] = pts[i + 1]
    const inLen = Math.hypot(cx - px, cy - py), outLen = Math.hypot(nx - cx, ny - cy)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const ax = cx - ((cx - px) / (inLen || 1)) * r, ay = cy - ((cy - py) / (inLen || 1)) * r
    const bx = cx + ((nx - cx) / (outLen || 1)) * r, by = cy + ((ny - cy) / (outLen || 1)) * r
    d += ` L${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`
  }
  const last = pts[pts.length - 1]
  d += ` L${last[0]} ${last[1]}`
  return d
}
