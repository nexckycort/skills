// Motor de demos con aparatos 3D: escena, poses, desenfoque de movimiento y portada. Todo depende solo del tiempo.
import * as THREE from 'three'
import { clamp, words as drawWords, type Entrance, type Line, type Placement } from './motion.ts'
import { canvasTexture, flat, type Body, type Point } from './shapes.ts'

export type Turn = [pitch: number, yaw: number, roll: number]
/** Un punto del aparato, su lugar en el encuadre, la escala y los giros en grados. */
export type Pose = [point: Point, place: Point, scale: number, turn: Turn]
export type Key = [time: number, ...pose: Pose]

export interface Area {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

export interface Movement {
  /** El plano corta en movimiento. `rest` lo deja quieto al empezar, al terminar o en ambos, por ejemplo si continúa en el siguiente. */
  rest?: 'start' | 'end' | 'both'
  /** Cuánto se retrasa el giro respecto a la posición, en la unidad de las claves. */
  lag?: number
  /** Fuerza de la flotación en este plano. 0 la apaga. */
  float?: number
}

export interface Panel {
  /** Separa el panel de la pantalla, en unidades de la escena. 0 lo deja pegado e invisible. */
  lift(height: number): void
}

/** Parte de la interfaz, en puntos. */
export type Region = Pick<Area, 'x' | 'y' | 'width' | 'height'>

export interface Framing {
  /** `beside` deja libre el sitio del título: a la izquierda en horizontal y arriba en vertical. `center` usa todo el encuadre. */
  at?: 'beside' | 'center'
  /** Parte del hueco que ocupa. Con más de 1 se sale. */
  fill?: number
  /** Puntos de aire alrededor de la parte. */
  margin?: number
  turn?: Turn
}

export type Device<B extends Body = Body> = B & {
  /** Pose que encuadra una parte de la interfaz, o el aparato completo si es `null`. */
  frame(region: Region | null, framing?: Framing): Pose
  /** Coloca el aparato según sus claves. La curva de Hermite evita que la cámara se frene en cada una. */
  pose(keys: Key[], time: number, movement?: Movement): void
  /** Trozo de la interfaz, en puntos, que puede despegarse de la pantalla. `under` es el color del hueco que deja. */
  panel(area: Area, under: string): Panel
}

export interface Layer {
  /** Objetos de la escena que forman la capa. */
  show: THREE.Object3D[]
  shadow: { x: number; y: number; blur: number; strength: number }
}

interface StageOptions {
  /** Recibe el fotograma terminado. */
  canvas: HTMLCanvasElement
  wide: boolean
  /** Tiempo de obturador en segundos: más largo, más estela. */
  shutter?: number
  /** Pasadas por fotograma en los movimientos rápidos. Los planos lentos usan menos. */
  samples?: number
  /** Fuerza de la flotación en todos los planos. 0 la apaga. */
  float?: number
  /** Cambia el vaivén, para que dos videos no floten igual. */
  seed?: number
  /** Color de la pared iluminada detrás de los aparatos. Los tonos claros se oscurecen. Con '#000' quedan sobre negro y sin sombra visible. */
  wall?: string
  /** Fuerza de la sombra sobre la pared, de 0 a 1. */
  shadow?: number
}

const quadVertex = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'

function studioLight(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene()
  room.background = new THREE.Color('#050505')
  const softbox = (position: [number, number, number], width: number, height: number, power: number, color = '#fff') => {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    light.position.set(...position)
    light.lookAt(0, 0, 0)
    room.add(light)
  }
  softbox([-6, 2, 2], 1.6, 9, 14, '#fff3e2')
  softbox([6, 1, 1], 1, 9, 10, '#ffe6c8')
  softbox([0, 7, 2], 9, 1.6, 9)
  softbox([2, -6, 4], 7, 0.8, 5, '#ffcf9a')
  softbox([-3, 3, 8], 2.4, 3, 0.8)
  softbox([4, -1, -7], 3, 8, 7)
  softbox([-5, 0, -6], 1, 8, 9, '#ffd9ae')
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture
}

/** Con `?draft` en la dirección, o DRAFT=1 al renderizar: mismos planos y tiempos, con menos pasadas y el 3D a la mitad de tamaño. */
const draft = new URLSearchParams(location.search).has('draft')
const detail = draft ? 0.5 : 1

/** Pared con un foco suave y la sombra real de los aparatos. Se pinta siempre detrás, aunque uno la atraviese al acercarse. */
function createBackdrop(renderer: THREE.WebGLRenderer, wide: boolean, color: THREE.Color, strength: number) {
  renderer.shadowMap.enabled = true
  const plane = new THREE.PlaneGeometry(16, 12)
  const wall = new THREE.Mesh(
    plane,
    new THREE.ShaderMaterial({
      // En vertical el foco queda bajo el título, para que arriba la pared ya sea casi negra.
      uniforms: { tone: { value: color }, spot: { value: wide ? [0.1, 0.1, 2.6, 1.5] : [-0.1, -0.6, 1.4, 1] } },
      vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 tone;uniform vec4 spot;varying vec2 p;void main(){vec2 d=(p-spot.xy)/spot.zw;gl_FragColor=vec4(tone*(.05+.95*exp(-dot(d,d))),1.);}',
      depthTest: false,
      depthWrite: false,
    }),
  )
  wall.renderOrder = -2
  // Va con los objetos opacos, para pintarse antes que el aparato. Por eso la mezcla es explícita.
  const floor = new THREE.Mesh(plane, new THREE.ShadowMaterial({ opacity: strength, transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false }))
  floor.renderOrder = -1
  floor.receiveShadow = true
  // Solo sirve para la sombra: la luz de los aparatos sale del entorno.
  const light = new THREE.DirectionalLight('#fff', 0.001)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.radius = 4
  light.shadow.bias = -0.002
  Object.assign(light.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 })
  const group = new THREE.Group().add(wall, floor, light, light.target)
  group.position.z = -0.95
  return {
    group,
    /** Reparte las pasadas del desenfoque por una luz ancha, y así la sombra pierde definición al alejarse. */
    aim(index: number, count: number) {
      const radius = 1.5 * Math.sqrt((index + 0.5) / count)
      light.position.set(-2.6 + radius * Math.cos(index * 2.39996), 4.2 + radius * Math.sin(index * 2.39996), 8)
    },
  }
}

export function createStage({ canvas, wide, shutter = 0.42 / 30, samples = 28, float = 1, seed = 0, wall = '#3d3a37', shadow = 0.85 }: StageOptions) {
  const count = draft ? Math.min(8, samples) : samples
  const W = (canvas.width = wide ? 1920 : 1080)
  const H = (canvas.height = wide ? 1080 : 1920)
  const g = canvas.getContext('2d', { alpha: false })!
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  // Si la tarjeta gráfica se reinicia, los fotogramas salen negros sin dar error. El render lo consulta y los repite.
  renderer.domElement.addEventListener('webglcontextlost', () => (window.lost = true))
  renderer.setSize(W * detail, H * detail, false)
  renderer.toneMapping = THREE.NoToneMapping
  renderer.autoClear = false
  // Una pared clara se come los títulos y la sombra: conserva el tono, pero en penumbra.
  const tone = new THREE.Color(wall)
  tone.multiplyScalar(Math.min(1, 0.22 / Math.max(tone.r, tone.g, tone.b, 1e-3)))
  const VH = wide ? 2.75 : 3.3
  const VW = (VH * W) / H
  const fov = 26
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(fov, W / H, 0.05, 60)
  camera.position.z = VH / 2 / Math.tan((fov * Math.PI) / 360)
  const environment = (scene.environment = studioLight(renderer))
  const backdrop = createBackdrop(renderer, wide, tone, shadow)
  scene.add(backdrop.group)
  const devices: Device[] = []
  const panels: THREE.Group[] = []
  const uploads = new Map<THREE.Group, () => void>()
  const refresh = () => {
    for (const { group } of devices) if (group.visible) uploads.get(group)?.()
  }

  /**
   * Chromium convierte en el procesador los lienzos que van a una textura sRGB: 0,1 s por fotograma.
   * Aquí sube el lienzo tal cual y la tarjeta gráfica lo pasa a la textura que usan los materiales.
   */
  function upload(body: Body, ui: HTMLCanvasElement) {
    const plain = new THREE.CanvasTexture(ui)
    plain.generateMipmaps = false
    plain.minFilter = plain.magFilter = THREE.NearestFilter
    const { colorSpace, anisotropy, minFilter } = body.texture
    const target = new THREE.WebGLRenderTarget(ui.width, ui.height, { colorSpace: colorSpace as THREE.ColorSpace, anisotropy, minFilter, generateMipmaps: true, depthBuffer: false })
    const swap = (holder: { map?: unknown; value?: unknown }, key: 'map' | 'value') => {
      if (holder[key] === body.texture) holder[key] = target.texture
    }
    body.group.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return
      const material = part.material as THREE.Material
      swap(material as { map?: unknown }, 'map')
      if (material instanceof THREE.ShaderMaterial) for (const uniform of Object.values(material.uniforms)) swap(uniform as { value?: unknown }, 'value')
    })
    body.texture.dispose()
    body.texture = target.texture
    const material = new THREE.ShaderMaterial({
      uniforms: { image: { value: plain } },
      vertexShader: quadVertex,
      // La textura de destino vuelve a codificar en sRGB.
      fragmentShader: 'uniform sampler2D image;varying vec2 u;void main(){vec3 c=texture2D(image,u).rgb;gl_FragColor=vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)),1.);}',
      depthTest: false,
    })
    uploads.set(body.group, () => {
      plain.needsUpdate = true
      quad.material = material
      renderer.setRenderTarget(target)
      renderer.render(quadScene, quadCamera)
    })
  }

  /** Añade un aparato. `ui` es su pantalla y fija la proporción del modelo. `scale` son los píxeles del lienzo por punto: con él, `frame`, `panel` y `uv` reciben puntos. */
  function add<B extends Body>(create: (ui: HTMLCanvasElement, environment: THREE.Texture) => B, ui: HTMLCanvasElement, scale = 1): Device<B> {
    const body = create(ui, environment)
    upload(body, ui)
    const { uv } = body
    body.uv = (x, y) => uv(x * scale, y * scale)
    const whole = new THREE.Box3().setFromObject(body.group)
    const device = Object.assign(body, {
      pose: (keys: Key[], time: number, movement?: Movement) => pose(body.group, keys, time, movement),
      panel: (area: Area, under: string) => panel(body, { width: ui.width / scale, height: ui.height / scale }, area, under),
      frame: (region: Region | null, framing?: Framing) => frame(body, whole, region, framing),
    })
    // El vidrio y los rótulos son transparentes y no dan sombra.
    body.group.traverse(part => {
      if (part instanceof THREE.Mesh) part.castShadow = !(part.material as THREE.Material).transparent
    })
    scene.add(body.group)
    devices.push(device)
    return device
  }

  /** Muestra solo estos aparatos. */
  const only = (...shown: Device[]) => {
    for (const { group } of devices) group.visible = shown.some(device => device.group === group)
  }

  function panel(body: Body, ui: { width: number; height: number }, { x, y, width, height, radius }: Area, under: string): Panel {
    const [left, top] = body.uv(x, y)
    const [right, bottom] = body.uv(x + width, y + height)
    const w = right - left
    const h = top - bottom
    const r = (radius * w) / width
    const geometry = flat(w, h, r)
    const { uv } = geometry.attributes
    if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * width) / ui.width, 1 - (y + (1 - uv.getY(i)) * height) / ui.height)
    const card = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: body.texture }))
    card.castShadow = true
    const soft = document.createElement('canvas')
    const margin = 0.25 * Math.max(w, h)
    soft.width = 512
    soft.height = Math.round((512 * (h + margin * 2)) / (w + margin * 2))
    const c = soft.getContext('2d')!
    const scale = 512 / (w + margin * 2)
    c.filter = `blur(${margin * 0.32 * scale}px)`
    c.beginPath()
    c.roundRect(margin * scale, margin * scale, w * scale, h * scale, r * scale)
    c.fill()
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w + margin * 2, h + margin * 2), new THREE.MeshBasicMaterial({ map: canvasTexture(soft), transparent: true, depthWrite: false }))
    const center = [(left + right) / 2, (top + bottom) / 2] as const
    // El hueco es un poco mayor para tapar el borde suavizado del panel original.
    const hole = new THREE.Mesh(flat(w * 1.004, h * 1.004, r), new THREE.MeshBasicMaterial({ color: under }))
    hole.position.set(...center, body.screenDepth + 0.0015)
    const group = new THREE.Group().add(hole, shadow, card)
    group.visible = false
    body.group.add(group)
    panels.push(group)
    return {
      lift(amount) {
        group.visible = amount > 0.001
        card.position.set(...center, body.screenDepth + 0.0025 + amount)
        shadow.position.set(center[0] + amount * 0.12, center[1] - amount * 0.25, body.screenDepth + 0.002)
        shadow.material.opacity = Math.min(0.5, amount * 4)
      },
    }
  }

  function frame({ uv }: Body, whole: THREE.Box3, region: Region | null, { at = 'beside', fill = 1, margin = 0, turn = [0, 0, 0] }: Framing = {}): Pose {
    const [left, top] = region ? uv(region.x - margin, region.y - margin) : [whole.min.x, whole.max.y]
    const [right, bottom] = region ? uv(region.x + region.width + margin, region.y + region.height + margin) : [whole.max.x, whole.min.y]
    // Centro y tamaño del hueco, en partes del encuadre.
    const [x, y, width, height] = at === 'center' ? [0, 0, 0.88, 0.88] : wide ? [0.24, 0, 0.48, 0.88] : [0, -0.15, 0.86, 0.66]
    return [[(left + right) / 2, (top + bottom) / 2], [x * VW, y * VH], fill * Math.min((width * VW) / (right - left), (height * VH) / (top - bottom)), turn]
  }

  /** Valores de las claves en un instante. Antes y después de ellas sigue la inercia, que se apaga al final. */
  function interpolate(rows: (readonly [number, number[]])[], time: number, rest: Movement['rest']) {
    let i = 0
    while (i < rows.length - 2 && time > rows[i + 1]![0]) i++
    const [t0, p0] = rows[i]!
    const [t1, p1] = rows[i + 1] ?? rows[i]!
    const before = rows[i - 1]
    const after = rows[i + 2]
    const span = t1 - t0 || 1
    const u = clamp((time - t0) / span)
    const early = Math.min(0, time - t0)
    const late = Math.max(0, time - t1)
    const slope = (a: number, b: number) => (Math.sign(a) === Math.sign(b) ? (2 * a * b) / (a + b || 1) : 0)
    return p0.map((a, j) => {
      const b = p1[j]!
      const d = (b - a) / span
      const start = before ? slope((a - before[1][j]!) / (t0 - before[0]), d) : rest === 'start' || rest === 'both' ? 0 : d
      const end = after ? slope(d, (after[1][j]! - b) / (after[0] - t1)) : rest === 'end' || rest === 'both' ? 0 : d
      const inside = (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * span * start + (-2 * u ** 3 + 3 * u * u) * b + (u ** 3 - u * u) * span * end
      return inside + early * start + end * 0.15 * span * (1 - Math.exp(-late / (0.15 * span)))
    })
  }

  /** Vaivén de un eje. La semilla cambia su ritmo y su fase. */
  const sway = (axis: number, speed: number, phase: number) => {
    const random = (k: number) => {
      const value = Math.sin(seed * 91.7 + axis * 47.3 + k * 13.1) * 43758.5453
      return value - Math.floor(value)
    }
    const pace = seed ? speed * (0.7 + 0.6 * random(1)) : speed
    const offset = seed ? 2 * Math.PI * random(2) : phase
    return (time: number) => Math.sin(time * pace + offset)
  }
  const sways = [sway(0, 0.9, 0), sway(1, 0.65, 1), sway(2, 0.5, 0)] as const

  function pose(group: THREE.Group, keys: Key[], time: number, { rest, lag = 0.2, float: strength = float }: Movement = {}) {
    const [px, py, x, y, logScale] = interpolate(keys.map(([t, point, place, scale]) => [t, [...point, ...place, Math.log(scale)]] as const), time, rest) as [number, number, number, number, number]
    // El giro llega después: si todo se detiene a la vez, el aparato parece no pesar.
    const [pitch, yaw, roll] = interpolate(keys.map(([t, , , , turn]) => [t, turn] as const), time - lag, rest) as Turn
    const degrees = Math.PI / 180
    const scale = Math.exp(logScale)
    group.rotation.set((pitch + 1.2 * strength * sways[0](time)) * degrees, (yaw + 1.8 * strength * sways[1](time)) * degrees, (roll + 0.6 * strength * sways[2](time)) * degrees)
    group.scale.setScalar(scale)
    const anchor = new THREE.Vector3(px, py, 0).applyEuler(group.rotation).multiplyScalar(scale)
    group.position.set(x - anchor.x, y - anchor.y, -anchor.z)
  }

  // Acumula varias pasadas en luz lineal: desenfoque de movimiento en el video y bordes suaves en la portada.
  const one = new THREE.WebGLRenderTarget(W * detail, H * detail, { type: THREE.HalfFloatType, samples: 4 })
  // Sumar en media precisión desvía los colores. Si la tarjeta no sabe mezclar en precisión completa, es lo que queda.
  const exact = renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('EXT_float_blend')
  const sum = new THREE.WebGLRenderTarget(W * detail, H * detail, { type: exact ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const accumulator = new THREE.ShaderMaterial({
    uniforms: { image: { value: one.texture }, weight: { value: 1 } },
    vertexShader: quadVertex,
    fragmentShader: 'uniform sampler2D image;uniform float weight;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(image,u).rgb,vec3(4.))*weight,1.);}',
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
  })
  const show = new THREE.ShaderMaterial({
    uniforms: { image: { value: sum.texture }, dither: { value: 0 } },
    vertexShader: quadVertex,
    // El ruido de medio nivel evita franjas en el degradado de la pared.
    fragmentShader: 'uniform sampler2D image;uniform float dither;varying vec2 u;void main(){vec3 c=clamp(texture2D(image,u).rgb,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+dither*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}',
    depthTest: false,
  })
  const quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(new THREE.PlaneGeometry(2, 2), accumulator)
  const quadScene = new THREE.Scene().add(quad)
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  /** Píxeles que recorre lo que más se mueve mientras el obturador está abierto. */
  function travel(set: (time: number) => void, time: number) {
    const corner = new THREE.Vector3()
    const project = (at: number) => {
      set(at)
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      const points: number[] = []
      scene.traverseVisible(part => {
        if (!(part instanceof THREE.Mesh) || part.parent === backdrop.group) return
        const geometry = part.geometry as THREE.BufferGeometry
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox!
        for (let i = 0; i < 8; i++) {
          corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(part.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
          // Detrás de la cámara la proyección no vale.
          const depth = Math.max(0.2, -corner.z)
          points.push((corner.x / depth) * camera.position.z * (W / VW), (corner.y / depth) * camera.position.z * (W / VW))
        }
      })
      return points
    }
    const from = project(time - shutter / 2)
    const to = project(time + shutter / 2)
    // Una pieza que aparece a mitad del obturador cuenta como movimiento rápido.
    if (from.length !== to.length) return Infinity
    return from.reduce((most, value, i) => Math.max(most, Math.abs(value - to[i]!)), 0)
  }

  function accumulate(count: number, background: number, prepare: (index: number) => void) {
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(sum)
    renderer.clear()
    renderer.setClearColor(background, 1)
    accumulator.uniforms.weight!.value = 1 / count
    for (let i = 0; i < count; i++) {
      prepare(i)
      renderer.setRenderTarget(one)
      renderer.clear()
      renderer.render(scene, camera)
      quad.material = accumulator
      renderer.setRenderTarget(sum)
      renderer.render(quadScene, quadCamera)
    }
    show.uniforms.dither!.value = Number(backdrop.group.visible)
    quad.material = show
    renderer.setRenderTarget(null)
    renderer.render(quadScene, quadCamera)
  }

  /** Dibuja el fotograma. `set` coloca la escena en cada instante mientras el obturador está abierto. */
  function render3D(set: (time: number) => void, time: number) {
    // Cada plano levanta los suyos en `set`. Sin esto quedarían los del plano dibujado antes.
    for (const panel of panels) panel.visible = false
    refresh()
    const passes = Math.round(clamp(12 + 0.8 * travel(set, time), Math.min(12, count), count))
    accumulate(passes, 0, i => {
      backdrop.aim(i, passes)
      // Cada pasada se desplaza menos de un píxel: suaviza bordes y textos finos sin más coste.
      camera.setViewOffset(W, H, ((i * 0.7548776662) % 1) - 0.5, ((i * 0.569840291) % 1) - 0.5, W, H)
      set(time + ((i + 0.5) / passes - 0.5) * shutter)
    })
    camera.clearViewOffset()
    g.drawImage(renderer.domElement, 0, 0, W, H)
  }

  /** Funde a la pared en penumbra el lado del título, arriba en vertical y a la izquierda en horizontal, para que nada pase por detrás. */
  const dusk = `#${tone.clone().multiplyScalar(0.05).getHexString()}`
  function shade(amount: number) {
    if (amount <= 0) return
    // Dónde empieza a aclararse y dónde termina.
    const [solid, end] = wide ? [0.4 * W, 0.62 * W] : [0.231 * H, 0.33 * H]
    const gradient = wide ? g.createLinearGradient(solid, 0, end, 0) : g.createLinearGradient(0, solid, 0, end)
    for (let i = 0; i <= 8; i++) {
      const fade = i / 8
      const alpha = Math.round(255 * 0.985 * clamp(amount) * (1 - fade * fade * (3 - 2 * fade)))
      gradient.addColorStop(fade, dusk + alpha.toString(16).padStart(2, '0'))
    }
    g.fillStyle = gradient
    if (wide) g.fillRect(0, 0, end, H)
    else g.fillRect(0, 0, W, end)
  }

  const words = (lines: Line[], time: number, end = Infinity, place: Placement = { x: W / 2, y: H / 2 }) => drawWords(g, lines, time, end, place)

  /** Cuánto se mete un aparato, de 0 a 1, en el lado del título de un encuadre horizontal. */
  function covered() {
    let left = Infinity
    for (const { group } of devices) {
      if (!group.visible) continue
      const { min, max } = new THREE.Box3().setFromObject(group)
      for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) if (z < camera.position.z) left = Math.min(left, 0.5 + (x * camera.position.z) / (camera.position.z - z) / VW)
    }
    return clamp((0.47 - left) / 0.08)
  }

  /**
   * Título en el hueco que deja `device.frame`: a la izquierda en horizontal y arriba en vertical, con la pared en penumbra detrás.
   * El tamaño sale del texto, para que la línea más larga llene el hueco. `scale` cambia el de una línea respecto a las demás.
   * `center` lo pone en medio del encuadre, para el cierre.
   */
  function headline(lines: (Omit<Line, 'size'> & { scale?: number })[], time: number, end = Infinity, { entrance = 'mask', center = false }: { entrance?: Entrance; center?: boolean } = {}) {
    const leading = center ? 1.2 : 1.04
    const sum = lines.reduce((total, { scale = 1 }) => total + scale, 0) * leading
    g.save()
    const widest = Math.max(
      ...lines.map(({ text, font, scale = 1 }) => {
        g.font = `100px ${font}`
        g.letterSpacing = '-1.8px'
        return (g.measureText(text).width / 100) * scale
      }),
    )
    g.restore()
    const room = wide && !center ? 0.4 * W : 0.8 * Math.min(W, 1300)
    const size = Math.min(room / widest, (wide ? 0.46 * H : 0.185 * H) / sum, wide ? 210 : 200)
    // En horizontal el velo solo entra si el aparato está detrás del título: con el plano entero, la pared ya queda libre.
    if (!center) shade(wide ? covered() : 1)
    words(lines.map(({ scale = 1, ...line }) => ({ ...line, size: size * scale })), time, end, { ...(center ? { x: W / 2, y: H / 2 } : wide ? { x: W * 0.25, y: H / 2 } : { x: W / 2, y: H * 0.15 }), entrance, leading })
  }

  /**
   * Recorte de una persona en el plano de la pantalla, que puede salirse del aparato.
   * Las medidas son píxeles del lienzo de la interfaz. `clip` es la altura donde termina la persona.
   */
  function cutout({ group: body, uv, screenDepth }: Body, image: HTMLImageElement, { x, y, width, clip }: { x: number; y: number; width: number; clip: number }) {
    const height = (width * image.height) / image.width
    const kept = Math.min(1, (clip - y) / height)
    const [left, top] = uv(x, y)
    const [right, bottom] = uv(x + width, y + height * kept)
    const map = new THREE.Texture(image)
    map.premultiplyAlpha = true
    map.anisotropy = 16
    map.needsUpdate = true
    const material = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, kept: { value: kept } },
      vertexShader: 'uniform float kept;varying vec2 u;void main(){u=vec2(uv.x,1.-(1.-uv.y)*kept);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // Pasa a luz lineal con el color sin multiplicar, para no oscurecer el pelo.
      fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){vec4 t=texture2D(map,u);vec3 c=t.rgb/max(t.a,1e-4);c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));gl_FragColor=vec4(c*t.a,t.a);}',
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    })
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(right - left, top - bottom), material)
    plane.position.set((left + right) / 2, (top + bottom) / 2, screenDepth)
    const group = new THREE.Group().add(plane)
    body.updateMatrix()
    group.applyMatrix4(body.matrix)
    scene.add(group)
    return group
  }

  /** La misma pose sobre negro y sobre blanco: su diferencia es la transparencia. */
  function capture(objects: THREE.Object3D[]) {
    const visible = scene.children.map(child => child.visible)
    for (const child of scene.children) child.visible = objects.includes(child)
    const metals = devices.flatMap(device => device.metals).map(metal => ({ metal, roughness: metal.roughness }))
    for (const { metal } of metals) metal.roughness = Math.max(0.5, metal.roughness) // En una imagen fija el reflejo nítido se ve punteado.
    refresh()
    const picture = document.createElement('canvas')
    picture.width = W
    picture.height = H
    const c = picture.getContext('2d', { willReadFrequently: true })!
    const [black, white] = [0, 0xffffff].map(background => {
      accumulate(25, background, i => camera.setViewOffset(W, H, ((i % 5) - 2) / 5, (Math.floor(i / 5) - 2) / 5, W, H))
      c.drawImage(renderer.domElement, 0, 0, W, H)
      return c.getImageData(0, 0, W, H)
    }) as [ImageData, ImageData]
    camera.clearViewOffset()
    for (const { metal, roughness } of metals) metal.roughness = roughness
    scene.children.forEach((child, i) => (child.visible = visible[i]!))
    for (let i = 0; i < black.data.length; i += 4) {
      let difference = 0
      for (let j = i; j < i + 3; j++) difference += white.data[j]! - black.data[j]!
      const alpha = clamp(1 - difference / 765)
      for (let j = i; j < i + 3; j++) black.data[j] = alpha ? black.data[j]! / alpha : 0
      black.data[i + 3] = alpha * 255
    }
    c.putImageData(black, 0, 0)
    return picture
  }

  /** Pinta las capas de atrás hacia delante, cada una con su sombra, sobre lo que ya hay en el fotograma. */
  function stack(layers: Layer[]) {
    for (const { show, shadow } of layers) {
      const picture = capture(show)
      const shape = document.createElement('canvas')
      shape.width = W
      shape.height = H
      const c = shape.getContext('2d')!
      c.drawImage(picture, 0, 0)
      c.globalCompositeOperation = 'source-in'
      c.fillStyle = '#331a0d'
      c.fillRect(0, 0, W, H)
      g.save()
      g.globalCompositeOperation = 'multiply'
      g.globalAlpha = shadow.strength
      g.filter = `blur(${shadow.blur}px)`
      g.drawImage(shape, shadow.x, shadow.y)
      g.restore()
      g.drawImage(picture, 0, 0)
    }
  }

  return { g, W, H, X: W / 2, Y: H / 2, VW, VH, scene, camera, add, only, render3D, headline, words, shade, cutout, stack }
}
