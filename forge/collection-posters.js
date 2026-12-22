// Original build-time poster geometry. X points forward, Z points up.
import * as T from 'three'
import { RoundedBoxGeometry } from '/inside-src/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'

const finish = (color, roughness = .6) => new T.MeshStandardMaterial({ color, roughness })
const shell = finish(0xd1d4d8), silver = finish(0x9399a1, .38), trim = finish(0x585d65)
const rubber = finish(0x2b2e34), glass = finish(0x16191f, .18), steel = finish(0x717882, .32)

function studio() {
  const body = new T.Group()
  body.scale.setScalar(.001) // model in millimetres, studio in metres
  function add(geo, material, x, y, z) {
    const part = new T.Mesh(geo, material)
    part.position.set(x, y, z)
    body.add(part)
    return part
  }
  function panel(mat, x, y, z, length, width, height, radius = 1) {
    return add(new RoundedBoxGeometry(length, width, height, 3, radius), mat, x, y, z)
  }
  function cylinder(mat, x, y, z, radius, length, axis = 'z', segments = 48) {
    const m = add(new T.CylinderGeometry(radius, radius, length, segments), mat, x, y, z)
    if (axis === 'z') m.rotation.x = Math.PI / 2
    if (axis === 'x') m.rotation.z = Math.PI / 2
    return m
  }
  function rod(mat, a, b, radius) {
    const v = new T.Vector3(...a), w = new T.Vector3(...b)
    const mid = v.clone().lerp(w, .5)
    const part = cylinder(mat, ...mid.toArray(), radius, v.distanceTo(w), 'y', 16)
    part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(v).normalize())
    return part
  }
  return { body, panel, cylinder, rod }
}

function x8() {
  const { body, panel, cylinder, rod } = studio()
  function disc(mat, r, z, h) { cylinder(mat, 0, 0, z, r, h, 'z', 144) }
  disc(rubber, 155, 16, 19)
  disc(trim, 171, 26, 15)
  disc(shell, 176, 56, 63)
  disc(steel, 175, 88, 2)
  disc(shell, 174, 90, 3)
  disc(trim, 165, 92, 1.6)
  disc(silver, 163, 94, 3)
  // Recessed controls in the flat lid, with a three-way surround.
  for (const a of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
    const x = 22 * Math.cos(a), y = 22 * Math.sin(a)
    for (const [mat, r, z] of [[shell, 7, 95.6], [glass, 5, 96.1]]) {
      panel(mat, 109+x/2, y/2, z, 22, r*2, 1, .45).rotation.z = a
      cylinder(mat, 109+x, y, z, r, 1.5)
      cylinder(mat, 109, 0, z, r, 1.5)
    }
    cylinder(shell, 109+x*.86, y*.86, 97, 1.3, 1)
  }
  // Bumper gap, optical window, cameras and edge sensor.
  for (const side of [-1, 1]) {
    panel(trim, 10, side*175.3, 56, 1.4, 2, 61)
    cylinder(rubber, -18, side*119, 28, 28, 35, 'y')
  }
  panel(rubber, 168, 0, 55, 21, 127, 48, 9)
  panel(glass, 176, 0, 55, 8, 120, 40, 4)
  for (const y of [-42, 0, 42]) {
    cylinder(trim, 180, y, 56, y ? 8 : 12, 2, 'x')
    cylinder(glass, 181, y, 56, y ? 6 : 9, 2, 'x')
    cylinder(steel, 182, y, 56, 3.5, 1, 'x')
    cylinder(shell, 183, y-1, 58, 1.3, 1, 'x')
  }
  panel(glass, 60, -164, 51, 36, 6, 28, 3).rotation.z = .35
  for (let j = 0; j < 17; j++) {
    const a = -1.79 - .034*j
    panel(trim, 176*Math.cos(a), 176*Math.sin(a), 51, 2, 2.4, 27).rotation.z = a
  }
  for (const dy of [-5, 0, 5]) rod(trim, [93,-110,9], [110+dy,-165,4], 2)
  return body
}

function luba() {
  const { body, panel, cylinder, rod } = studio()
  // Chassis, raised shoulder panels and tapered nose.
  panel(rubber, -15, 0, 90, 477, 335, 85, 27)
  panel(trim, 0, 0, 123, 474, 360, 45, 17)
  panel(shell, -22, 0, 161, 445, 342, 64, 28)
  panel(shell, 165, 0, 155, 310, 137, 57, 19).rotation.y = .12
  panel(trim, 278, 0, 136, 92, 114, 32, 9).rotation.y = .12
  panel(glass, 320, 0, 135, 12, 95, 27, 5)
  panel(rubber, -201, 0, 185, 110, 210, 26, 11)
  panel(silver, -204, 0, 199, 69, 133, 13, 6)
  panel(trim, -211, 0, 207, 47, 75, 9, 4)
  for (const side of [-1, 1]) {
    panel(shell, 122, side*117, 164, 259, 117, 52, 18).rotation.z = -side*.38
    panel(steel, 39, side*110, 192, 182, 17, 4, 2).rotation.z = -side*.27
    panel(rubber, -54, side*176, 127, 209, 27, 38, 9)
    for (let j = -2; j <= 2; j++) panel(trim, j*22-57, side*186, 128, 6, 12, 22)
    rod(steel,[229,side*44,74],[225,side*194,74],18)
    rod(rubber,[207,side*44,74],[317,side*55,50],13)
    // Deep rear treads and paired rings of transverse front rollers.
    for (const [x, z, r] of [[-196,100,94],[218,76,65]]) {
      const y = side*204
      cylinder(rubber, x, y, z, r, 85, 'y')
      for (let j = 0; j < 20; j++) {
        const a = Math.PI*j/10
        for (const k of [-1, 1]) {
          const angle = a+k*.045
          const px = x + r*Math.cos(angle), pz = z + r*Math.sin(angle)
          if (x < 0) {
            const tread = panel(rubber, px, y+k*21, pz, 14, 48, 16, 3)
            tread.rotation.order = 'YXZ'
            tread.rotation.y = -angle
            tread.rotation.x = k*.41
          } else {
            const roller = cylinder(trim, px, y+k*22, pz, 10, 30, 'y', 14)
            roller.rotation.order = 'YXZ'
            roller.rotation.y = -angle
            roller.rotation.x = .6
          }
        }
      }
      for (const [mat, size, offset] of [[trim,.72,42],[silver,.59,45],[rubber,.5,47],[steel,.27,50],[shell,.19,53]])
        cylinder(mat,x,y+side*offset,z,r*size,5,'y')
      for (let j = 0; j < 6; j++) {
        const a = Math.PI*j/3
        panel(silver,x+r*.38*Math.cos(a),y+side*50,z+r*.38*Math.sin(a),r*.34,4,8).rotation.y = -a
      }
    }
  }
  panel(rubber, 324, 0, 54, 32, 493, 58, 11)
  panel(shell, 336, 0, 52, 30, 492, 47, 10)
  panel(glass, 347, 0, 69, 12, 293, 17, 5)
  panel(trim, -70, 0, 214, 54, 110, 65, 14)
  panel(steel, -62, 0, 252, 78, 182, 53, 14)
  panel(glass, -24, 0, 250, 15, 171, 46, 7)
  for (const side of [-1, 1]) {
    cylinder(silver, -16, side*59, 250, 16, 3, 'x')
    cylinder(glass, -14, side*59, 250, 12, 5, 'x')
    cylinder(steel, -11, side*59, 250, 5, 2, 'x')
  }
  return body
}

export const posters = {
  'mammotion-luba-2-awd': { build: luba, view: [1.1,-1.55,.83] },
  'ecovacs-deebot-x8-pro-omni': { build: x8, view: [1.55,-1.18,1.08] },
}
