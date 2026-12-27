// Geometrías y materiales que comparten los aparatos, y lo que cada uno debe ofrecer al motor.
import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

export type Point = [x: number, y: number]

export interface Body {
  group: THREE.Group
  /** Metales del cuerpo. La portada los suaviza para que el reflejo no se vea punteado. */
  metals: THREE.MeshStandardMaterial[]
  /** Interfaz, tomada del lienzo que recibe el aparato. */
  texture: THREE.CanvasTexture
  /** Punto de la interfaz, en píxeles del lienzo, dentro del aparato. */
  uv(x: number, y: number): Point
  screenDepth: number
}

export function rounded(w: number, h: number, r: number) {
  const shape = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  shape.moveTo(x + r, y)
  shape.lineTo(x + w - r, y)
  shape.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  shape.lineTo(x + w, y + h - r)
  shape.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  shape.lineTo(x + r, y + h)
  shape.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  shape.lineTo(x, y + r)
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return shape
}

/** Placa plana con esquinas redondeadas y la textura completa de borde a borde. */
export function flat(w: number, h: number, r: number) {
  const geometry = new THREE.ShapeGeometry(rounded(w, h, r), 24)
  const { position, uv } = geometry.attributes
  if (position && uv) for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5)
  return geometry
}

/** Placa con volumen y canto biselado, centrada en el origen. */
export function slab(w: number, h: number, r: number, depth: number, bevel: number) {
  const geometry = new THREE.ExtrudeGeometry(rounded(w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel)), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 32 })
  return toCreasedNormals(geometry.translate(0, 0, bevel - depth / 2), 0.6)
}

export function canvasTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  texture.minFilter = THREE.LinearMipmapLinearFilter
  return texture
}

/** Manchas amplias que se repiten sin costura, de 0 a 1. Sin detalle fino: brillaría y temblaría al moverse. */
function smudges(size: number, seed: number) {
  const random = (x: number, y: number, k: number) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + k * 74.7 + seed * 19.3) * 43758.5453
    return value - Math.floor(value)
  }
  const ease = (x: number) => x * x * (3 - 2 * x)
  const values = new Float32Array(size * size)
  for (const [k, [cells, weight]] of ([[3, 0.5], [7, 0.3], [17, 0.2]] as const).entries())
    for (let i = 0; i < values.length; i++) {
      const x = ((i % size) / size) * cells
      const y = (Math.floor(i / size) / size) * cells
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const at = (dx: number, dy: number) => random((left + dx) % cells, (top + dy) % cells, k)
      const [u, v] = [ease(x - left), ease(y - top)]
      values[i]! += weight * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v)
    }
  return values
}

/** Pulido desigual, como el de un objeto usado: la aspereza varía entre `from` y `to`. En metal, más de 0,07 de diferencia parece suciedad. */
export function worn(material: THREE.MeshStandardMaterial, from: number, to: number, seed = 1) {
  const size = 256
  const pixels = new Uint8Array(size * size * 4)
  for (const [i, value] of smudges(size, seed).entries()) {
    const spread = Math.max(0, Math.min(1, (value - 0.25) * 2))
    pixels.fill(Math.round((255 * (from + (to - from) * spread)) / to), i * 4, i * 4 + 4)
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  material.roughness = to
  material.roughnessMap = map
  return material
}

/** Reflejo del estudio sobre la pantalla. Three.js ignora envMapIntensity si el entorno viene de la escena, así que lleva su propio envMap. */
export function glassMaterial(environment: THREE.Texture, intensity = 0.13) {
  const glass = new THREE.MeshStandardMaterial({ color: '#000', metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMap: environment, envMapIntensity: intensity })
  return worn(glass, 0.05, 0.13, 3)
}

export function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material)
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
