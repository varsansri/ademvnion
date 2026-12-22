import * as T from 'three'
import { buildR1 } from '../../forge/r1-poster.js'
import { box, chip, mat, silk } from './parts'
import { bake, own, type Kit } from './rebuilt'

// Use the very same shells for the poster and viewer. Each cutaway sits in the
// local units of its shell. The neutral board layouts illustrate relative positions.
const graphite = mat('#303843'), ceramic = mat('#e2e6ec'), alloy = mat('#a4adb8', .36, .5)
const black = mat('#10151c'), lens = mat('#222932', .12, .42), pad = mat('#7dd3fc')
type XYZ = [number, number, number]

function disc(g: T.Object3D, m: T.Material, r: number, h: number, x = 0, y = 0, z = 0) {
  const d = new T.Mesh(new T.CylinderGeometry(r, r, h, 32), m)
  d.rotation.x = Math.PI / 2
  d.position.set(x, y, z + h / 2)
  g.add(d)
  return d
}

function pcb(g: T.Group, w: number, h: number, label = '') {
  box(g, w, h, 1, graphite)
  const s = Math.min(w, h) * .06
  for (const sign of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = sign * (w/2 - s), y = end * (h/2 - s)
      disc(g, alloy, s*.56, .14, x, y, 1)
      disc(g, black, s*.31, .2, x, y, 1)
    }
    for (let i = -3; i <= 3; i++) {
      box(g, s*.62, s*.47, .6, i % 2 ? alloy : ceramic, sign*(w/2-s), i*h*.087, 1)
      box(g, w*.12, .16, .05, pad, sign*(w*.44-w*.06-s), i*h*.087, 1)
    }
  }
  if (label) silk(g, label, 0, -h*.36, 1, Math.min(h*.14, w*1.18/label.length))
}

function optics(g: T.Group, spacing: number, radius: number) {
  for (const sign of [-1, 1]) {
    const x = sign * spacing/2
    disc(g, black, radius*1.2, radius*.9, x, 0, 1)
    disc(g, alloy, radius, radius*.2, x, 0, 1+radius*.9)
    disc(g, lens, radius*.84, radius*.3, x, 0, 1+radius*1.1)
    disc(g, ceramic, radius*.17, .15, x-radius*.23, radius*.23, 1+radius*1.4)
  }
}

function motor(g: T.Group, r: number, h: number) {
  disc(g, alloy, r, h)
  disc(g, graphite, r*.88, 1, 0, 0, h)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI/6
    box(g, r*.28, r*.18, r*.17, ceramic, Math.cos(a)*r*.66, Math.sin(a)*r*.66, h+1).rotation.z = a
  }
  disc(g, black, r*.42, r*.2, 0, 0, h+1)
  disc(g, alloy, r*.2, r*.36, 0, 0, h+1)
}

function cutaway(group: T.Group) {
  const shell = new Set<T.Material>()
  group.traverse(o => {
    if (o instanceof T.Mesh) shell.add(o.material)
    if (o instanceof T.Group && o !== group) o.userData.live = true
  })
  // Merge only within a rigid piece. Moving joints keep their own local frame.
  const rigid: T.Group[] = []
  group.traverse(o => { if (o instanceof T.Group) rigid.push(o) })
  for (const g of rigid) bake(g)
  const parts = new Map<string, T.Object3D>()
  const inner: T.Group[] = []
  function part(id: string, at: XYZ, face: 'front'|'top'|'side' = 'top', parent: T.Object3D = group) {
    const g = new T.Group()
    g.position.set(...at)
    if (face === 'front') g.rotation.set(Math.PI/2, 0, Math.PI/2, 'ZXY')
    if (face === 'side') g.rotation.x = Math.PI/2
    parent.add(g)
    if (id) parts.set(id, g)
    inner.push(g)
    return g
  }
  function finish(animate: (seconds: number) => void): Kit {
    for (const g of inner) { bake(g); own(g) }
    let start: number | undefined
    return { group, shell: [...shell], inner, parts, tick(t, playing) {
      if (!playing && start === undefined) return false
      if (playing) start ??= t
      animate(playing ? t - start! : 0)
      if (!playing) start = undefined
      return true
    } }
  }
  return { part, finish }
}

function r1() {
  const body: T.Group = buildR1()
  const { part, finish } = cutaway(body)
  const head = part('head', [-7, 0, 304], 'front')
  pcb(head, 42, 32, 'RDK X5 Module')
  chip(head, 16, 13, 0, 2, 1, [])
  for (let i = 0; i < 7; i++) box(head, 1, 12, 3, alloy, i*2-6, 2, 2)
  const cameras = part('camera', [21, 0, 303], 'front')
  pcb(cameras, 39, 11)
  optics(cameras, 24, 4)
  const main = part('main', [-4, 0, 223], 'front')
  pcb(main, 58, 70, '711 MAIN BOARD')
  for (let i = -1; i <= 1; i++) box(main, 10, 5, 4, ceramic, i*15, 29, 1)
  const cpu = part('brain', [0, 0, 232], 'front')
  pcb(cpu, 40, 29, '8+64G')
  chip(cpu, 16, 14, -4, 2, 1, ['Rockchip', 'RK3588S2'])
  for (const y of [-3, 5]) box(cpu, 7, 6, 1, black, 11, y, 1)
  const wifi = part('wifi', [0,-12,210], 'front')
  pcb(wifi, 21, 14)
  chip(wifi, 12, 9, 0, 0, 1, ['Realtek', 'RTL8852BU'])
  const radio = part('radio', [0,12,210], 'front')
  pcb(radio, 18, 12)
  chip(radio, 12, 8, 0, 0, 1, ['YS.PPRF_23'])
  for (const side of [-1, 1]) {
    for (const [x,y,z,r] of [[8,29,88,11],[0,21,142,12],[-4,33,22,7]]) {
      motor(part(side < 0 && z === 88 ? 'joints' : '', [x, side*y+5, z], 'side'), r, 10)
    }
    const shoulder = body.getObjectByName(side < 0 ? 'rightShoulder' : 'leftShoulder')!
    motor(part('', [0, 6, 0], 'side', shoulder), 12, 12)
    motor(part('', [0, 4, 0], 'side', shoulder.children.find(c => c instanceof T.Group)), 9, 8)
  }
  const shoulder = body.getObjectByName('rightShoulder')!
  const elbow = body.getObjectByName('rightElbow')!
  return finish(t => {
    const lift = T.MathUtils.smoothstep(t, 0, .8)
    shoulder.rotation.set(-.89*lift, -.5*lift, .15*lift)
    elbow.rotation.x = (-1.68 + .36*Math.sin(t*6))*lift
  })
}

export function buildOriginal(slug: string): Kit {
  switch (slug) {
    case 'unitree-r1': return r1()
    default: throw new Error('Unknown robot ' + slug)
  }
}
