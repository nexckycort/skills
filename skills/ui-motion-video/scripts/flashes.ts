// Busca destellos según WCAG 2.3.1 sobre una versión reducida del video. Lo usa review.ts.

/** Celdas por lado de la cuadrícula. La ventana de WCAG mide un tercio del ancho y del alto. */
export const grid = 48
const field = grid / 3
const step = field / 4
const area = (field * field) / 4
const cells = grid * grid

export interface Flash {
  kind: 'luz' | 'rojo'
  /** Segundos. */
  from: number
  to: number
  /** Mayor número de destellos dentro de un segundo. */
  rate: number
  /** Zona afectada, en fracciones del cuadro: x, y, ancho, alto. */
  zone: [number, number, number, number]
}

const linear = Float64Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))

/** Sigue cada celda y avisa cuando su valor cambia de sentido más que el umbral. */
function tracker(crosses: (extreme: number, value: number, cell: number) => boolean, moved?: (cell: number) => void) {
  const low = new Float64Array(cells).fill(Infinity)
  const high = new Float64Array(cells).fill(-Infinity)
  const direction = new Int8Array(cells)
  return (cell: number, value: number) => {
    // Solo importa el extremo contrario al sentido actual. Al empezar valen los dos.
    if (value > high[cell]!) high[cell] = value
    if (value < low[cell]!) low[cell] = value
    const now = direction[cell]!
    let next = 0
    if (now <= 0 && value > low[cell]! && crosses(low[cell]!, value, cell)) next = 1
    else if (now >= 0 && value < high[cell]! && crosses(high[cell]!, value, cell)) next = -1
    if (!next) return 0
    direction[cell] = next
    low[cell] = high[cell] = value
    moved?.(cell)
    return next
  }
}

/**
 * Un destello son dos cambios opuestos y simultáneos en al menos la cuarta parte de una ventana.
 * Devuelve los tramos con más de `limit` destellos en un segundo.
 */
export function findFlashes(pixels: Uint8Array, fps: number, limit = 3): Flash[] {
  const count = Math.floor(pixels.length / (cells * 3))
  const starts = Array.from({ length: (grid - field) / step + 1 }, (_, i) => i * step)
  const windows = starts.flatMap(y => starts.map(x => ({ x, y })))
  // Un cambio puede repartirse entre varios fotogramas.
  const together = Math.max(1, Math.round(fps / 15))

  const scan = (kind: Flash['kind'], update: (cell: number, r: number, g: number, b: number) => number) => {
    const last = { up: new Int32Array(cells).fill(-1e9), down: new Int32Array(cells).fill(-1e9) }
    const state = windows.map(() => ({ direction: 0, changes: [] as number[] }))
    const found: (Flash & { end: number })[] = []
    for (let frame = 0; frame < count; frame++) {
      const base = frame * cells * 3
      let changed = false
      for (let cell = 0; cell < cells; cell++) {
        const i = base + cell * 3
        const move = update(cell, linear[pixels[i]!]!, linear[pixels[i + 1]!]!, linear[pixels[i + 2]!]!)
        if (!move) continue
        changed = true
        last[move > 0 ? 'up' : 'down'][cell] = frame
      }
      if (!changed) continue
      for (const [index, { x, y }] of windows.entries()) {
        let up = 0
        let down = 0
        for (let row = y; row < y + field; row++)
          for (let cell = row * grid + x; cell < row * grid + x + field; cell++) {
            const rise = last.up[cell]!
            const fall = last.down[cell]!
            if (rise > fall && frame - rise < together) up++
            else if (fall > rise && frame - fall < together) down++
          }
        const window = state[index]!
        // Al desplazar una lista, unas celdas se aclaran mientras otras se oscurecen. Solo cuenta el cambio neto.
        const direction = up - down >= area ? 1 : down - up >= area ? -1 : 0
        if (!direction || direction === window.direction) continue
        window.direction = direction
        window.changes.push(frame)
        while (window.changes[0]! <= frame - fps) window.changes.shift()
        const rate = Math.floor(window.changes.length / 2)
        if (rate <= limit) continue
        const start = window.changes[0]!
        const open = found.find(flash => start <= flash.end)
        if (open) {
          const [left, top, width, height] = open.zone
          open.from = Math.min(open.from, start / fps)
          open.end = frame
          open.rate = Math.max(open.rate, rate)
          const right = Math.max(left + width, (x + field) / grid)
          const bottom = Math.max(top + height, (y + field) / grid)
          const x0 = Math.min(left, x / grid)
          const y0 = Math.min(top, y / grid)
          open.zone = [x0, y0, right - x0, bottom - y0]
        } else found.push({ kind, from: start / fps, to: 0, end: frame, rate, zone: [x / grid, y / grid, field / grid, field / grid] })
      }
    }
    return found.map(({ end, ...flash }) => ({ ...flash, to: (end + 1) / fps }))
  }

  // Luminancia relativa: cambia 0,1 o más y el lado oscuro está por debajo de 0,8.
  const light = tracker((extreme, value) => Math.abs(value - extreme) >= 0.1 && Math.min(value, extreme) < 0.8)
  // Rojo saturado: basta con que lo sea uno de los dos lados del cambio.
  const saturated = new Uint8Array(cells)
  const wasSaturated = new Uint8Array(cells)
  const red = tracker(
    (extreme, value, cell) => Math.abs(value - extreme) >= 20 / 320 && Boolean(saturated[cell]! | wasSaturated[cell]!),
    cell => (wasSaturated[cell] = saturated[cell]!),
  )
  return [
    ...scan('luz', (cell, r, g, b) => light(cell, 0.2126 * r + 0.7152 * g + 0.0722 * b)),
    ...scan('rojo', (cell, r, g, b) => {
      const sum = r + g + b
      saturated[cell] = Number(sum > 0 && r / sum >= 0.8)
      if (saturated[cell]) wasSaturated[cell] = 1
      return red(cell, Math.max(0, r - g - b))
    }),
  ].sort((a, b) => a.from - b.from)
}
