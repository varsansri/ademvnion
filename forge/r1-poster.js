// Original poster model based on img/robots/unitree-r1-card.svg.
// Used for the collection render and the live teardown. X forward, Z up.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function buildR1() {
  const robot = new T.Group()
  let parent = robot
  const finish = (color, roughness = .65) => new T.MeshStandardMaterial({color, roughness})
  const white = finish(0xc7cbd0), grey = finish(0x989da4), alloy = finish(0x686d74)
  const seal = finish(0x34383e), glass = finish(0x20242b, .23)

  function add(geometry, material, x, y, z) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  // Taper the lower edge of a moulded panel while keeping its rounded seams.
  function panel(mat, x, y, z, depth, width, height, radius, taper = 0) {
    const geo = new RoundedBoxGeometry(depth, width, height, 5, radius)
    if (taper) {
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const scale = 1 - taper * (.5 - p.getZ(i) / height)
        p.setX(i, p.getX(i) * scale)
        p.setY(i, p.getY(i) * scale)
      }
      geo.computeVertexNormals()
    }
    return add(geo, mat, x, y, z)
  }
  function barrel(mat, x, y, z, r, length, axis = 'y') {
    const mesh = add(new T.CylinderGeometry(r, r, length, 48), mat, x, y, z)
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    return mesh
  }
  function joint(mat, side, x, y, z, r) {
    barrel(alloy, x, side*y, z, r, r*1.45)
    barrel(mat, x, side*(y+r*.56), z, r*1.02, r*.5)
    barrel(seal, x, side*(y+r*.82), z, r*.73, 1)
    barrel(grey, x, side*(y+r*.86), z, r*.64, 2)
    barrel(alloy, x, side*(y+r*.95), z, r*.32, 1)
  }

  // Split helmet, recessed dark faceplate, stereo optics and neck bearing.
  barrel(seal, 0, 0, 267, 13, 23, 'z')
  barrel(grey, 0, 0, 266, 16, 5, 'z')
  panel(white, -3, 0, 303, 58, 65, 58, 25, .08)
  panel(alloy, 6, 0, 301, 48, 65, 39, 18, .08)
  panel(glass, 11, 0, 302, 42, 64, 36, 16, .12)
  panel(grey, 19, 0, 281, 10, 29, 3, 1.5)
  for (const s of [-1, 1]) {
    barrel(grey, 32, 12*s, 303, 4, 2, 'x')
    barrel(glass, 33, 12*s, 303, 3, 1, 'x')
    barrel(white, 34, 12*s-1, 304, 1, .5, 'x')
    barrel(grey, -8, 31*s, 302, 10, 3)
    barrel(alloy, -8, 33*s, 302, 7, 1)
  }

  // Carrier, sloped breastplate with three vents, waist and hip yoke.
  panel(grey, -5, 0, 221, 48, 85, 84, 15, .37)
  panel(white, 1, 0, 246, 52, 84, 38, 12, .1)
  panel(alloy, 14, 0, 218, 31, 57, 71, 10, .28)
  panel(white, 16, 0, 218, 29, 55, 69, 9, .28)
  for (let i = -1; i <= 1; i++)
    panel(seal, 28.6+i*.3, 0, 226+i*4, 2, i ? 18 : 22, 1.7, .8)
  barrel(seal, 0, 0, 178, 21, 14, 'z')
  barrel(grey, 0, 0, 178, 22, 4, 'z')
  panel(white, 0, 0, 159, 41, 64, 34, 11, .15)
  panel(alloy, 19, 0, 158, 6, 32, 18, 6, .35)

  for (const s of [-1, 1]) {
    const shell = s < 0 ? white : grey
    // Nested rotations at the shoulder and elbow keep the hand on its forearm.
    const shoulder = new T.Group(), elbow = new T.Group()
    shoulder.name = s < 0 ? 'rightShoulder' : 'leftShoulder'
    elbow.name = s < 0 ? 'rightElbow' : 'leftElbow'
    robot.add(shoulder)
    parent = shoulder
    joint(shell, s, 0, 47, 244, 16)
    panel(shell, 0, s*58, 213, 29, 26, 49, 10, .22).rotation.x = s*.34
    panel(alloy, 0, s*70, 214, 8, 2, 27, 1).rotation.x = s*.34
    shoulder.add(elbow)
    parent = elbow
    joint(shell, s, 1, 68, 186, 12)
    panel(shell, 6, s*75, 157, 30, 29, 44, 10, .25).rotation.set(s*.22, -.18, 0)
    panel(grey, 8, s*87, 158, 15, 3, 24, 1.5).rotation.x = s*.22
    barrel(seal, 10, s*79, 134, 9, 9, 'z')
    panel(alloy, 11, s*80, 122, 20, 18, 21, 6)
    panel(shell, 11, s*86, 124, 19, 8, 15, 4)
    for (let i = -1; i <= 1; i++) panel(grey, 11+i*6, s*80, 112, 5, 15, 10, 2)

    parent = robot
    elbow.position.set(1, s*68, 186)
    for (const child of elbow.children) child.position.sub(elbow.position)
    shoulder.position.set(0, s*47, 244)
    for (const child of shoulder.children) child.position.sub(shoulder.position)
    joint(grey, s, 0, 21, 142, 15)
    panel(shell, 4, s*25, 120, 38, 33, 53, 12, .16).rotation.set(s*.13, -.12, 0)
    panel(grey, 20, s*25, 119, 7, 19, 37, 3, .36).rotation.y = -.15
    joint(shell, s, 8, 29, 88, 14)
    panel(shell, 1, s*31, 53, 34, 31, 57, 10, .32).rotation.set(s*.07, .21, 0)
    panel(grey, 15, s*31, 55, 8, 19, 45, 4, .4).rotation.y = .26
    barrel(alloy, -4, s*33, 22, 9, 22)
    panel(shell, 5, s*33, 13, 48, 26, 17, 7).rotation.y = .13
    panel(alloy, 6, s*33, 5, 52, 28, 8, 3)
    panel(seal, 6, s*33, 2, 51, 27, 4, 1.5)
  }
  robot.scale.setScalar(.004)
  return robot
}
