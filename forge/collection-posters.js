// Shared exterior models for the card renders and live viewers. X forward, Z up.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

export function x8() {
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

function s8() {
  const { body, panel } = studio()
  // Wash dock with a recessed bay, removable tanks and dust bag cover.
  panel(trim, -222, 28, 9, 466, 417, 17, 8)
  panel(shell, -227, 28, 18, 458, 424, 14, 6)
  panel(shell, -371, 28, 92, 165, 418, 162, 17)
  panel(glass, -284, 28, 85, 14, 374, 103, 6)
  panel(shell, -324, 28, 212, 267, 426, 117, 18)
  panel(trim, -319, 28, 270, 258, 408, 8, 4)
  panel(glass, -191, 28, 170, 5, 377, 27, 2)
  panel(silver, -189, 28, 214, 5, 68, 4)
  for (const [y, width, mat] of [[-111,138,shell],[30,137,silver],[168,133,steel]]) {
    panel(mat, -323, y, 351, 250, width, 161, 13)
    panel(trim, -324, y, 413, 250, width+1, 5, 2)
    panel(mat, -324, y, 421, 253, width+1, 16, 7)
    panel(trim, -199, y, 394, 8, 81, 20, 4)
    panel(mat, -192, y, 401, 12, 93, 10, 4)
    if (y > 0) for (let j = -6; j <= 6; j++)
      panel(mat, -198, y+8*j, 327, 5, 4, 92, 2)
  }
  const robot = s8Robot()
  body.add(...robot.children)
  return body
}

export function s8Robot() {
  const { body, panel, cylinder, rod } = studio()
  // Low circular bumper, flush lid, raised scanner and its supports.
  function disc(mat, r, z, h, x = 0) { cylinder(mat, x, 0, z, r, h, 'z', 128) }
  disc(rubber, 154, 14, 22)
  disc(shell, 175, 43, 49)
  disc(trim, 174, 68, 3)
  disc(shell, 175, 74, 10)
  disc(silver, 154, 79, 2)
  disc(shell, 152, 80, 2)
  for (const [mat, r, z, h] of [[silver,52,82,3],[shell,50,85,4],[glass,40,94,17],
                                [shell,50,105,6],[silver,37,108,1],[shell,35,109,1]])
    disc(mat,r,z,h,-48)
  for (const side of [-1, 1]) {
    panel(silver, 0, side*174, 44, 2, 4, 49)
    panel(shell, -48, side*45, 94, 18, 8, 17, 2)
    cylinder(rubber, 5, side*119, 28, 28, 32, 'y')
  }
  panel(silver, 98, 0, 82, 24, 78, 3, 1)
  for (const y of [-25, 0, 25]) cylinder(shell, 98, y, 84, 10, 2)
  panel(trim, 165, 0, 43, 25, 152, 46, 10)
  panel(glass, 174, 0, 43, 12, 142, 40, 6)
  for (const y of [-49,-13,13,49]) {
    cylinder(steel, 180, y, 44, 8, 2, 'x')
    cylinder(glass, 181, y, 44, 6, 2, 'x')
    cylinder(silver, 182, y-1, 46, 2, 1, 'x')
  }
  panel(glass, 70, -159, 45, 32, 6, 23, 3).rotation.z = .42
  for (let i = 0; i < 19; i++) {
    const a = -1.72 - .033*i
    panel(trim, 175*Math.cos(a), 175*Math.sin(a), 43, 2, 2.2, 28).rotation.z = a
  }
  const brush = new T.Group()
  brush.name = 'sideBrush'
  body.add(brush)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2/5 - .8
    brush.add(rod(trim, [0,0,0], [66*Math.cos(a),66*Math.sin(a),-6], 2))
  }
  brush.position.set(101,-103,10)
  cylinder(steel,101,-103,10,12,8)
  // Paired rubber rollers ahead of the wide rear mop pad.
  for (const x of [-23,12]) {
    cylinder(rubber,x,0,15,15,188,'y')
    for (const side of [-1,1])
      panel(steel,x,side*46,1,4,94,3).rotation.z = side*.13
  }
  panel(silver,-97,0,8,94,206,10,5)
  panel(trim,-97,0,3,91,202,5,2)
  return body
}

export const posters = {
  'roborock-s8-pro-ultra': { build: s8, view: [1.33,-1.47,.92] },
  'mammotion-luba-2-awd': { build: luba, view: [1.1,-1.55,.83] },
  'ecovacs-deebot-x8-pro-omni': { build: x8, view: [1.55,-1.18,1.08] },
}
