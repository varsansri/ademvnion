import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildMower, buildVacuum, go1Inside, g1Inside, light } from './rebuilt'
import { buildOriginal } from './originals'

export { buildVacuum }

// The 3D view on every photo-teardown page (/inside/<slug>/). (The file keeps
// its first name, toon.ts, from a cartoon-shaded version he turned down: it is
// now realistic, physically based materials, the same look as the Go2 page.)
// One file for all robots: the page carries its own settings in
// <script id="toon-data">, written by build_teardowns.py from teardowns.py.
//   kind 'menagerie' -> published model from /3d/<slug>.json + .glb
//   kind 'mower' / 'vacuum' -> an approximate shape built here, sized from the
//   teardown photos (the page says it is approximate).
// Style rules for this site: realistic 3D, no outlines, one accent colour for
// the inside parts; status is shown by pin shape, never by colour.

type Shape = 'h' | 'm' | 'x' | 'i' | 'n'
interface Pin { n: number; part: string; name: string; text: string; status: Shape; at?: number[]; body?: string }
interface Cfg { slug: string; kind: 'menagerie' | 'mower' | 'vacuum' | 'original'; play: string; view: number[]; pins: Pin[] }
interface Robot {
  group: THREE.Group
  shell: THREE.Material[]                       // faded in X-ray
  inner: THREE.Object3D[]                       // shown in X-ray
  parts: Map<string, THREE.Object3D>            // part id -> its rebuilt 3D object (pins find it, picks light it)
  anchor: (body?: string) => THREE.Object3D
  tick: (t: number, playing: boolean) => boolean // true when something moved
}

const ACCENT = '#7dd3fc'

// --- realistic materials: each surface gets a finish, lit by a soft room ---
type Finish = 'plastic' | 'gloss' | 'rubber' | 'metal' | 'glass'
const FINISH: Record<Finish, { roughness: number; metalness: number }> = {
  plastic: { roughness: 0.5, metalness: 0.1 }, gloss: { roughness: 0.26, metalness: 0.05 },
  rubber: { roughness: 0.88, metalness: 0 }, metal: { roughness: 0.32, metalness: 0.85 },
  glass: { roughness: 0.06, metalness: 0.3 },
}
const mat = (color: THREE.ColorRepresentation, finish: Finish, shell?: THREE.Material[]) => {
  const m = new THREE.MeshStandardMaterial({ color, ...FINISH[finish] })
  shell?.push(m)
  return m
}

async function main(root: HTMLElement, stage: HTMLElement, cfg: Cfg) {
  const robot: Robot = cfg.kind === 'menagerie' ? await menagerie(cfg)
    : { ...(cfg.kind === 'original' ? buildOriginal(cfg.slug) : cfg.kind === 'mower' ? buildMower() : buildVacuum()), anchor: () => robot.group }
  const spot = cfg.slug === 'boston-dynamics-spot'
  const h2 = cfg.slug === 'unitree-h2'
  const callouts = spot || h2 || cfg.kind === 'original' || cfg.kind === 'vacuum'
  stage.classList.toggle('callouts', callouts)

  const small = matchMedia('(max-width: 900px)').matches
  const renderer = new THREE.WebGLRenderer({ antialias: spot || h2 || !small, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  stage.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  // A soft studio room for reflections, so plastic, rubber and metal read as themselves.
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()
  scene.add(robot.group)
  for (const o of robot.inner) o.visible = false
  robot.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.noShadow) m.castShadow = true })
  scene.add(new THREE.HemisphereLight('#dfe7ff', '#0b0d12', 0.9))
  const sun = new THREE.DirectionalLight('#ffffff', 2.4)
  scene.add(sun, sun.target)

  // Frame the robot from its own size, looking from cfg.view.
  scene.updateMatrixWorld(true)
  const bb = new THREE.Box3()
  robot.group.traverseVisible(o => { const m = o as THREE.Mesh; if (m.isMesh) bb.expandByObject(m) })
  const sphere = bb.getBoundingSphere(new THREE.Sphere())
  const FOV = 30
  const camera = new THREE.PerspectiveCamera(FOV, 1, sphere.radius * 0.05, sphere.radius * 20)
  camera.up.set(0, 0, 1)
  const HOME_TGT = sphere.center.clone()
  const dist = sphere.radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2)) * 1.1
  const HOME_CAM = HOME_TGT.clone().add(new THREE.Vector3().fromArray(cfg.view).normalize().multiplyScalar(dist))
  camera.position.copy(HOME_CAM)
  camera.lookAt(HOME_TGT)
  camera.updateMatrixWorld()
  // Frame the actual silhouette and leave room for the controls and numbered callouts.
  const bounds = new THREE.Box2()
  // Keep the standing silhouette for framing while Spot moves its legs.
  const standing: { pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; world: THREE.Matrix4 }[] = []
  if (callouts) {
    const point = new THREE.Vector3()
    robot.group.traverseVisible(o => {
      if (!(o instanceof THREE.Mesh)) return
      const pos = o.geometry.attributes.position
      if (spot) standing.push({ pos, world: o.matrixWorld.clone() })
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(camera)
        bounds.expandByPoint(new THREE.Vector2(point.x, point.y))
      }
    })
  }

  sun.position.copy(sphere.center).add(new THREE.Vector3(0.6, -0.9, 1.6).multiplyScalar(sphere.radius * 2))
  sun.target.position.copy(sphere.center)
  sun.castShadow = true
  sun.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024)
  const sc = sun.shadow.camera as THREE.OrthographicCamera
  sc.left = sc.bottom = -sphere.radius * 1.4; sc.right = sc.top = sphere.radius * 1.4
  sc.near = sphere.radius * 0.2; sc.far = sphere.radius * 6
  sun.shadow.bias = -0.0005
  const floor = new THREE.Mesh(new THREE.CircleGeometry(sphere.radius * 1.6, 48), new THREE.ShadowMaterial({ opacity: 0.35 }))
  floor.receiveShadow = true
  scene.add(floor)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(HOME_TGT)
  controls.enableDamping = true
  controls.enableZoom = false                             // the wheel belongs to the page...
  controls.enablePan = false
  controls.minPolarAngle = 0.2
  controls.maxPolarAngle = cfg.kind === 'menagerie' ? 1.75 : 2.6   // mower and vacuum: turn them over
  controls.minDistance = dist * 0.08
  controls.maxDistance = dist * 1.8
  // ...until you click the model: then the wheel (or a pinch) zooms in to read the chips.
  renderer.domElement.addEventListener('pointerdown', () => { controls.enableZoom = true })
  root.addEventListener('mouseleave', () => { controls.enableZoom = false })

  // --- where each pin sits: on top of its rebuilt part, or at a fixed point ---
  robot.group.updateMatrixWorld(true)
  const pinObj = new Map<number, { obj: THREE.Object3D; local: THREE.Vector3; r: number }>()
  for (const p of cfg.pins) {
    const obj = robot.parts.get(p.part)
    if (!obj || p.at) continue
    const bb = new THREE.Box3().setFromObject(obj, true)
    const c = bb.getCenter(new THREE.Vector3()); c.z = bb.max.z
    pinObj.set(p.n, { obj, local: obj.worldToLocal(c.clone()), r: bb.getBoundingSphere(new THREE.Sphere()).radius })
  }

  // --- pins: numbered buttons that follow their 3D point; shape = status ---
  const pinsEl = stage.querySelector('.pins') as HTMLElement
  const info = root.querySelector('.info') as HTMLElement
  const intro = info.innerHTML
  const list = root.querySelector('.plist') as HTMLElement
  const pinFor = new Map<number, HTMLButtonElement>()
  const leaders = new Map<number, HTMLElement>()
  for (const p of cfg.pins) {
    if (callouts) {
      const line = document.createElement('i')
      line.className = 'leader'
      pinsEl.prepend(line)
      leaders.set(p.n, line)
    }
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'pin s-' + p.status
    b.textContent = String(p.n)
    b.style.setProperty('--c', '#e9edf3')
    b.setAttribute('aria-label', `${p.n}. ${p.name}`)
    b.addEventListener('click', () => select(p.n))
    pinsEl.appendChild(b)
    pinFor.set(p.n, b)
    const li = document.createElement('li')
    li.innerHTML = `<button type="button" data-n="${p.n}"><i class="s-${p.status}" style="--c:#e9edf3">${p.n}</i>${p.name}</button>`
    li.querySelector('button')!.addEventListener('click', () => select(p.n))
    list.appendChild(li)
  }
  const worldOf = (p: Pin, out: THREE.Vector3) => {
    if (spot) {
      // Use the near leg and camera housing on each side of the robot.
      const eye = camera.position, side = eye.y > 0 ? 'l' : 'r'
      const end = eye.x < 0 ? 'h' : 'f'
      if (p.part === 'hips') {
        // Looking end-on, the nose or tail hides the inner end of the
        // hip joint. Follow its axis to the exposed end of the housing.
        const row = Math.abs(eye.y) > Math.abs(eye.x) ? 'f' : end
        const offset = .022 + .039 * Math.max(0, 1 - 2 * Math.abs(eye.y) / dist)
        return robot.anchor(row + side + '_hip').localToWorld(out.set(0, side === 'l' ? offset : -offset, 0))
      }
      if (p.part === 'mount') return robot.anchor('body').localToWorld(out.set(.06, side === 'l' ? .09 : -.09, .078))
      if (p.part === 'knees') {
        const row = Math.abs(eye.y) > Math.abs(eye.x) ? 'h' : end
        return robot.anchor(row + side + '_lleg').getWorldPosition(out)
      }
      if (p.part === 'rear' && eye.x > -.45) {
        return robot.anchor('body').localToWorld(out.set(-.14, eye.y > 0 ? .115 : -.115, .03))
      }
      if (p.part === 'front' && eye.y > 0) return robot.anchor('body').localToWorld(out.set(.42, .035, .01))
    }
    const o = pinObj.get(p.n)
    return o ? o.obj.localToWorld(out.copy(o.local)) : robot.anchor(p.body).localToWorld(out.fromArray(p.at ?? [0, 0, 0]))
  }

  const LABEL: Record<Shape, string> = { h: 'Read', m: 'Matched', x: 'Ground blank', i: 'Inferred', n: 'Not visible' }
  if (spot || h2) LABEL.h = 'Known'
  let selected: number | null = null
  function select(n: number) {
    selected = selected === n ? null : n
    const p = cfg.pins.find(x => x.n === selected)
    for (const [k,b] of pinFor) {
      for (const button of [b, list.querySelector('button[data-n="' + k + '"]')!]) {
        button.classList.toggle('on', k === selected)
        button.setAttribute('aria-pressed', String(k === selected))
      }
    }
    // A chip can be a child of another selectable part, such as the Qrevo board.
    // Clear the previous highlight before lighting the new selection.
    robot.parts.forEach(o => light(o, false))
    const target = p && robot.parts.get(p.part)
    if (target) {
      light(target, true)
      if (!xray) setXray(true)
    }
    focus(p ?? null)
    info.innerHTML = p
      ? `<p class="k"><span class="chip"><i class="st ${p.status}"></i>${LABEL[p.status]}</span> Part ${p.n}</p><h3>${p.name}</h3><p>${p.text}</p><p><a href="#p-${p.part}">Full details ↓</a></p>`
      : intro
    invalidate()
  }

  // --- camera glide to a picked part ---
  let goal: { pos: THREE.Vector3; tgt: THREE.Vector3 } | null = null
  function focus(p: Pin | null) {
    if (!p) { goal = { pos: HOME_CAM.clone(), tgt: HOME_TGT.clone() }; return }
    if (h2) {
      const dir = new THREE.Vector3(1, p.part === 'camera' ? -.15 : -.8, .06).normalize()
      goal = { pos: HOME_TGT.clone().addScaledVector(dir, dist), tgt: HOME_TGT.clone() }
      return
    }
    if (spot) {
      // Keep the whole robot in frame on a phone, even with a moving knee.
      const view = p.part === 'mount' ? [.4, -1, 1] : p.part === 'rear' ? [-1.5, -1, .45] : p.part === 'front' ? [1.5, -1, .45] : [.55, -1.7, .4]
      goal = { pos: HOME_TGT.clone().addScaledVector(new THREE.Vector3().fromArray(view).normalize(), dist), tgt: HOME_TGT.clone() }
      return
    }
    const at = worldOf(p, new THREE.Vector3())
    const dir = camera.position.clone().sub(controls.target).normalize()
    const near = pinObj.get(p.n)
    const from = near?.obj.userData.focusFrom
    if (from) dir.fromArray(from).normalize()
    // Close enough to read the markings on a board; further back for big parts.
    const d = near ? (callouts ? Math.max(near.r * 6 * camera.zoom, dist * .09) : Math.max(near.r * 3.2, dist * 0.12)) : dist * 0.62
    goal = { pos: at.clone().addScaledVector(dir, d), tgt: at }
  }

  // --- X-ray ---
  let xray = false
  const xrayBtn = root.querySelector('[data-act="xray"]') as HTMLButtonElement
  function setXray(on: boolean) {
    xray = on
    for (const o of robot.inner) o.visible = on
    for (const m of robot.shell) {
      m.transparent = on || !!m.userData.alwaysTransparent
      if ((spot || h2) && m instanceof THREE.MeshStandardMaterial) {
        m.emissive.setHex(on ? 0x65686e : 0)
      }
      m.opacity = on ? (spot ? .18 : .14) : 1
      m.depthWrite = !on
      m.needsUpdate = true
    }
    xrayBtn.classList.toggle('on', on)
    xrayBtn.setAttribute('aria-pressed', String(on))
    invalidate()
  }
  xrayBtn.addEventListener('click', () => setXray(!xray))

  let playing = false
  const playBtn = root.querySelector('[data-act="play"]') as HTMLButtonElement
  playBtn.textContent = cfg.play
  playBtn.addEventListener('click', () => {
    playing = !playing
    playBtn.classList.toggle('on', playing)
    playBtn.setAttribute('aria-pressed', String(playing))
    playBtn.textContent = playing ? 'Stop' : cfg.play
    if (playing && spot) {
      // A slight angle lets the far feet stay visible in profile.
      const pos = HOME_TGT.clone().addScaledVector(new THREE.Vector3(.19, -1, .12).normalize(), dist)
      goal = { pos, tgt: HOME_TGT.clone() }
    }
    if (!playing) robot.tick(0, false)
    invalidate()
  })
  ;(root.querySelector('[data-act="reset"]') as HTMLButtonElement).addEventListener('click', () => {
    if (playing) playBtn.click()
    if (selected !== null) select(selected)
    goal = null
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    camera.position.copy(HOME_CAM); controls.target.copy(HOME_TGT); controls.update()
    setXray(false)
  })

  // --- size, render on demand ---
  let w = 1, h = 1
  const lastEye = new THREE.Vector3()
  function fitSpot() {
    if (lastEye.equals(camera.position)) return
    lastEye.copy(camera.position)
    // The long body fills more of the frame when seen from above.
    // Fit each new orbit angle between the pins and above the buttons.
    const frame = new THREE.Box2(), view = new THREE.Matrix4()
    const point = new THREE.Vector3(), xy = new THREE.Vector2()
    for (const { pos, world } of standing) {
      view.multiplyMatrices(camera.matrixWorldInverse, world)
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos, i).applyMatrix4(view)
        frame.expandByPoint(xy.set(point.x, point.y).divideScalar(-point.z))
      }
    }
    const size = frame.getSize(xy)
    const width = Math.min(w - 100, h * 1.3 - 44)
    const scale = Math.min(width / size.x, (h - 92) / size.y)
    camera.zoom = scale * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / h
    const center = frame.getCenter(xy)
    camera.setViewOffset(w, h, center.x * scale, 22 - center.y * scale, w, h)
  }
  const resize = () => {
    w = stage.clientWidth; h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.zoom = Math.min(1, camera.aspect / 1.35)
    if (spot) {
      lastEye.set(0, 0, 0)
      controls.minDistance = dist * .9
    } else if (callouts) {
      const size = bounds.getSize(new THREE.Vector2())
      const center = bounds.getCenter(new THREE.Vector2())
      camera.zoom = Math.min((w-100)*2/h/size.x, (h-90)*2/h/size.y)
      camera.setViewOffset(w, h, center.x*h*camera.zoom/2, 22-center.y*h*camera.zoom/2, w, h)
    }
    camera.updateProjectionMatrix()
  }
  resize()
  let dirty = true
  const invalidate = () => { dirty = true }
  controls.addEventListener('change', invalidate)
  controls.addEventListener('start', () => { goal = null })
  new ResizeObserver(() => { resize(); invalidate() }).observe(stage)
  let visible = true
  new IntersectionObserver(es => { visible = es[0].isIntersecting; invalidate() }, { rootMargin: '100px' }).observe(stage)

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const v = new THREE.Vector3()
  // Split the projected points between two columns, then keep each side in
  // vertical order. Even neighbouring chips have separate targets on a phone.
  function placeCallouts() {
    const points = cfg.pins.map(p => {
      worldOf(p, v).project(camera)
      // A far-side camera would otherwise appear on the wrong end of the shell.
      const hidden = spot && !xray && (p.part === 'front' && camera.position.x < .4 ||
        p.part === 'rear' && camera.position.x > -.45 && Math.abs(camera.position.y) < .25)
      return { hidden, n: p.n, x: (v.x+1)*w/2, y: (1-v.y)*h/2, visible: Math.abs(v.z) < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }
    }).sort((a,b) => a.x-b.x)
    const half = Math.ceil(points.length / 2)
    ;[points.slice(0,half), points.slice(half)].forEach((column, side) => {
      column.sort((a,b) => a.y-b.y).forEach((p, i) => {
        const b = pinFor.get(p.n)!, line = leaders.get(p.n)!
        const x = w/2 + (side ? 1 : -1)*Math.min(w/2 - 28, h*.65)
        // Leave the outer knee clear as it swings past the side camera.
        const y = spot && column.length === 3 ? [32, h*.3, h-88][i] : 32 + (h-112)*(i+.5)/column.length
        b.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
        if (spot) b.style.opacity = p.hidden ? '.65' : '1'
        line.style.visibility = p.visible && !p.hidden ? 'visible' : 'hidden'
        line.style.width = Math.hypot(p.x-x, p.y-y) + 'px'
        line.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + Math.atan2(p.y-y, p.x-x) + 'rad)'
        line.classList.toggle('on', selected === p.n)
      })
    })
  }
  const placePins = () => {
    if (callouts) return placeCallouts()
    for (const p of cfg.pins) {
      worldOf(p, v).project(camera)
      const b = pinFor.get(p.n)!
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05
      b.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -50%)`
      b.style.visibility = off ? 'hidden' : 'visible'
    }
  }

  const t0 = performance.now()
  renderer.setAnimationLoop(() => {
    if (!visible) return
    if (goal) {
      camera.position.lerp(goal.pos, calm ? 1 : .2); controls.target.lerp(goal.tgt, calm ? 1 : .2)
      if (camera.position.distanceTo(goal.pos) < dist * 0.002) goal = null
      dirty = true
    }
    if ((playing || !calm) && robot.tick((performance.now() - t0) / 1000, playing)) dirty = true
    if (!dirty) return
    dirty = false
    controls.update()
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    if (spot) fitSpot()
    placePins()
    renderer.render(scene, camera)
  })

  stage.querySelector('.load')?.remove()
  root.classList.add('ready')
  ;(window as any).__toon = { camera, controls, setXray, select, invalidate, robot, play: (on: boolean) => { if (on !== playing) playBtn.click() } }
}

// ---------------------------------------------------------------------------
// published models (MuJoCo Menagerie): body tree + one packed GLB.
interface Body { name: string; parent: string | null; pos: number[]; quat: number[]; joint: { name: string; axis: number[]; range: number[] } | null }
interface Geom { body: string; mesh: string; color: number[]; pos: number[]; quat: number[] }
interface MData { bodies: Body[]; geoms: Geom[]; home: Record<string, number>; home_height: number }

async function menagerie(cfg: Cfg): Promise<Robot> {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const [data, pack] = await Promise.all([
    fetch(`/3d/${cfg.slug}.json`).then(r => r.json()) as Promise<MData>,
    loader.loadAsync(`/3d/${cfg.slug}.glb`),
  ])
  // Meshes by node name. gltfpack quantises positions under a scale/offset
  // node: walk up to the real named node and bake to Float32 (see hero.ts).
  const geos = new Map<string, THREE.BufferGeometry>()
  pack.scene.updateMatrixWorld(true)
  pack.scene.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    let named: THREE.Object3D | null = o
    while (named && (!named.name || /^mesh_\d+$/.test(named.name))) named = named.parent
    if (!named) return
    const rel = new THREE.Matrix4().copy(named.matrixWorld).invert().multiply(m.matrixWorld)
    const src = m.geometry.attributes.position
    const pos = new Float32Array(src.count * 3)
    for (let i = 0; i < src.count; i++) { pos[i * 3] = src.getX(i); pos[i * 3 + 1] = src.getY(i); pos[i * 3 + 2] = src.getZ(i) }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    if (m.geometry.index) geo.setIndex(m.geometry.index.clone())
    geo.applyMatrix4(rel)
    geo.computeVertexNormals()
    if (!geos.has(named.name)) geos.set(named.name, geo)
  })

  const group = new THREE.Group()
  const pivots = new Map<string, THREE.Group>()
  const joints = new Map<string, { pivot: THREE.Group; axis: THREE.Vector3; home: number }>()
  for (const b of data.bodies) {
    const carrier = new THREE.Group()
    carrier.position.fromArray(b.pos)
    carrier.quaternion.set(b.quat[1], b.quat[2], b.quat[3], b.quat[0])   // MuJoCo quat is w,x,y,z
    const pivot = new THREE.Group()
    carrier.add(pivot)
    ;(b.parent ? pivots.get(b.parent)! : group).add(carrier)
    pivots.set(b.name, pivot)
    if (b.joint) joints.set(b.joint.name, { pivot, axis: new THREE.Vector3().fromArray(b.joint.axis).normalize(), home: data.home[b.joint.name] ?? 0 })
  }
  const first = data.bodies[0]
  pivots.get(first.name)!.parent!.position.z = data.home_height

  // Two finishes from the model's own two materials: dark parts and light parts.
  const shell: THREE.Material[] = []
  // A robot drawn only in dark parts (the Go1) gets a mid grey, or it vanishes on the dark page.
  const allDark = data.geoms.every(g => g.color[0] + g.color[1] + g.color[2] < 1)
  const DARK = mat(cfg.slug === 'boston-dynamics-spot' ? '#41444a' : allDark ? '#5b616c' : '#1b1e25', 'plastic', shell), LIGHT = mat('#d9dde3', 'plastic', shell)
  for (const g of data.geoms) {
    const geo = geos.get(g.mesh)
    if (!geo) continue
    const m = new THREE.Mesh(geo, g.color[0] + g.color[1] + g.color[2] < 1 ? DARK : LIGHT)
    m.position.fromArray(g.pos)
    m.quaternion.set(g.quat[1], g.quat[2], g.quat[3], g.quat[0])
    pivots.get(g.body)!.add(m)
  }

  const set = (name: string, q: number) => { const j = joints.get(name); if (j) j.pivot.quaternion.setFromAxisAngle(j.axis, q) }
  joints.forEach((j, name) => set(name, j.home))
  if (cfg.slug === 'unitree-h2') {
    return { group, shell, anchor: body => pivots.get(body ?? 'pelvis')!, ...h2Model(group, pivots, data, set) }
  }
  if (cfg.slug === 'boston-dynamics-spot') {
    return { group, shell, anchor: body => pivots.get(body ?? 'body')!, ...spotModel(group, pivots, data, set) }
  }
  const legs = ['FR', 'FL', 'RR', 'RL']
  const isDog = joints.has('FR_thigh_joint')
  let wasPlaying = false

  const bodies = data.bodies.map(b => ({ name: b.name, joint: b.joint }))
  const inside = cfg.slug === 'unitree-go1' ? go1Inside(pivots, bodies) : g1Inside(pivots, bodies)

  return {
    group, shell, inner: inside.inner, parts: inside.parts,
    anchor: body => (body && pivots.get(body)) || pivots.get(first.name)!,
    tick: (t, playing) => {
      if (!playing && !wasPlaying) {
        // Idle: a slow breath, so the robot never looks frozen.
        const s = Math.sin(t * 1.6) * 0.5 + 0.5
        if (isDog) for (const l of legs) { set(`${l}_thigh_joint`, (joints.get(`${l}_thigh_joint`)!.home) + 0.05 * s); set(`${l}_calf_joint`, joints.get(`${l}_calf_joint`)!.home - 0.1 * s) }
        else { set('waist_pitch_joint', 0.03 * s); set('left_elbow_joint', 1.28 + 0.06 * s); set('right_elbow_joint', 1.28 + 0.06 * s) }
        return true
      }
      wasPlaying = playing
      if (isDog) {
        // Trot in place: diagonal pairs lift together.
        const w = t * Math.PI * 2 * 2.2
        for (const l of legs) {
          const ph = w + (l === 'FR' || l === 'RL' ? 0 : Math.PI)
          const lift = Math.max(0, Math.sin(ph))
          set(`${l}_thigh_joint`, joints.get(`${l}_thigh_joint`)!.home + 0.22 * Math.cos(ph) * 0.6 + 0.15 * lift)
          set(`${l}_calf_joint`, joints.get(`${l}_calf_joint`)!.home - 0.45 * lift)
        }
      } else {
        // Humanoid: raise the right arm and wave.
        const w = Math.sin(t * Math.PI * 2 * 1.4)
        set('right_shoulder_pitch_joint', -1.1)
        set('right_shoulder_roll_joint', -0.5)
        set('right_shoulder_yaw_joint', 0.2)
        set('right_elbow_joint', 0.2 + 0.1 * w)
        set('right_wrist_roll_joint', 0.5 * w)
        set('waist_yaw_joint', 0.05 * w)
      }
      if (!playing) joints.forEach((j, name) => set(name, j.home))
      return true
    },
  }
}

// Spot's MJCF describes the shell and hinges. Show the joint axes and camera
// positions as markers, without modelling the contents of the body.
// H2's training XML welds both head links. The nod is an illustration around
// the existing pitch carrier. Markers follow the joint origins, never inferred boards.
function h2Model(group: THREE.Group, pivots: Map<string, THREE.Group>, data: MData,
                 set: (name: string, angle: number) => void) {
  const parts = new Map<string, THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>>()
  const inner: THREE.Object3D[] = []
  group.position.z -= new THREE.Box3().setFromObject(group, true).min.z
  function marker(id: string, body: string, radius: number, x = 0, y = 0, z = 0) {
    const material = parts.get(id)?.material ?? mat('#e9edf3', 'plastic')
    const dot = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), material)
    dot.position.set(x, y, z)
    pivots.get(body)!.add(dot)
    inner.push(dot)
    if (!parts.has(id)) parts.set(id, dot)
  }
  marker('camera', 'head_yaw_link', .022, .08, 0, .006)
  for (const b of data.bodies) {
    if (b.name.startsWith('head_')) marker('head', b.name, .018)
    if (!b.joint) continue
    const part = /shoulder|elbow|wrist/.test(b.name) ? 'arms'
      : /hip|knee|ankle/.test(b.name) ? 'legs' : 'waist'
    marker(part, b.name, part === 'arms' ? .021 : .027)
  }
  const head = pivots.get('head_pitch_link')!
  let start: number | undefined
  function tick(t: number, playing: boolean) {
    if (!playing && start === undefined) return false
    start ??= t
    const phase = playing ? (t - start) % 4 : 0
    // Ease into a greeting, nod as the forearm reaches the top, then lower it.
    const pulse = (delay: number, duration: number) =>
      Math.sin(Math.PI * THREE.MathUtils.clamp((phase - delay) / duration, 0, 1)) ** 2
    const reach = pulse(0, 3.6)
    const move = (key: string, offset: number) => set(key, data.home[key] + offset)
    move('right_shoulder_pitch_joint', -.48 * reach)
    move('right_shoulder_roll_joint', -.22 * reach)
    move('right_elbow_joint', -1.37 * pulse(.2, 3.2))
    head.rotation.y = .17 * pulse(1.1, 1.4)
    if (!playing) start = undefined
    return true
  }
  return { parts, inner, tick }
}

function spotModel(group: THREE.Group, pivots: Map<string, THREE.Group>, data: MData,
                   set: (name: string, angle: number) => void) {
  const parts = new Map<string, THREE.Object3D>()
  const inner: THREE.Object3D[] = []
  const marker = (part: string, body: string, x: number, y: number, z: number, axis?: 'x' | 'y') => {
    const shape = part === 'mount' ? new THREE.BoxGeometry(.49, .012, .009)
      : axis ? new THREE.CylinderGeometry(.026, .026, .065, 32) : new THREE.SphereGeometry(.018, 24, 16)
    // All markers in a group light up together, even on separate moving links.
    const first = parts.get(part) as THREE.Mesh | undefined
    const m = new THREE.Mesh(shape, first?.material ?? mat('#b8bdc5', 'plastic'))
    if (axis === 'x') m.rotation.z = Math.PI / 2
    m.position.set(x, y, z)
    pivots.get(body)!.add(m)
    inner.push(m)
    if (!parts.has(part)) parts.set(part, m)
  }
  group.position.z -= new THREE.Box3().setFromObject(group, true).min.z
  marker('front', 'body', .42, -.035, .01)
  marker('front', 'body', .42, .035, .01)
  marker('rear', 'body', -.425, 0, .01)
  for (const side of [-1, 1]) {
    marker('rear', 'body', -.14, side * .115, .03)
    marker('mount', 'body', 0, side * .09, .078)
  }
  const legs = ['fr', 'hl', 'fl', 'hr']
  for (const leg of legs) {
    marker('hips', leg + '_uleg', 0, 0, 0, 'y')
    marker('hips', leg + '_hip', 0, 0, 0, 'x')
    marker('knees', leg + '_lleg', 0, 0, 0, 'y')
  }

  // Solve the two-link leg in the sagittal plane. The shin ends at
  // the centre of the foot sphere. The thigh has an offset knee pivot.
  const [dx, , dz] = data.bodies.find(b => b.name === 'fr_lleg')!.pos
  const bias = Math.atan2(dx, -dz)
  const a = Math.hypot(dx, dz), b = .3365
  const hip = data.home.fr_hy, knee = data.home.fr_kn
  const reach = a * Math.sin(hip - bias) + b * Math.sin(hip + knee)
  const drop = a * Math.cos(hip - bias) + b * Math.cos(hip + knee)
  // The packed soles are not perfect spheres. Track their actual lowest
  // vertex as the shin rotates, without moving the torso to compensate.
  const soles = legs.map(leg => {
    const shin = pivots.get(leg + '_lleg')!.children.find(o => o instanceof THREE.Mesh) as THREE.Mesh
    const pos = shin.geometry.attributes.position, points: number[] = []
    for (let i = 0; i < pos.count; i++) {
      if (pos.getZ(i) < -.29) points.push(pos.getX(i), pos.getZ(i))
    }
    return points
  })
  const height = data.home_height + group.position.z
  function pose(phase: number) {
    legs.forEach((leg, i) => {
      // Each diagonal spends half the cycle on the ground. Local +x points
      // forward, so increasing reach moves the foot back at constant speed.
      const step = ((phase + (i < 2 ? 0 : .5)) % 1) * 2
      const swing = Math.max(0, step - 1)
      const x = reach + .19 * (step - .5 - 2*swing*swing*(3 - 2*swing))
      const lift = .09 * Math.sin(Math.PI * swing) ** 2
      let z = drop - lift, thigh = 0, shin = 0
      for (let pass = 0; pass < 3; pass++) {
        const bend = -Math.acos((x*x + z*z - a*a - b*b) / (2*a*b))
        thigh = Math.atan2(x, z) - Math.atan2(b*Math.sin(bend), a+b*Math.cos(bend))
        shin = thigh + bend
        if (pass === 2) break
        const sin = Math.sin(shin), cos = Math.cos(shin), foot = soles[i]
        let low = Infinity
        for (let k = 0; k < foot.length; k += 2) low = Math.min(low, cos*foot[k+1] - sin*foot[k])
        z += height - a*Math.cos(thigh) + low - lift - .0001
      }
      set(leg + '_hy', thigh + bias)
      set(leg + '_kn', shin - thigh - bias)
    })
  }
  let start: number | undefined
  function tick(t: number, playing: boolean) {
    if (!playing) {
      if (start === undefined) return false
      start = undefined
      for (const [name, angle] of Object.entries(data.home)) set(name, angle)
      return true
    }
    start ??= t
    pose((t - start) / 1.08)
    return true
  }
  return { parts, inner, tick }
}

// Start last: the mower and vacuum are built synchronously, so every constant
// above (FINISH, mat) must exist before main() runs.
const rootEl = document.getElementById('toon-3d')
const stageEl = document.getElementById('toonstage')
const dataEl = document.getElementById('toon-data')
if (rootEl && stageEl && dataEl) {
  main(rootEl, stageEl, JSON.parse(dataEl.textContent || '{}')).catch(err => { console.error(err); rootEl.classList.add('failed') })
}
