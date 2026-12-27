// Easings y utilidades de lienzo.
export const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Entrada y salida suaves. */
export const io = (x: number) => {
  const t = clamp(x)
  return t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2
}
/** Entrada rápida, final suave. */
export const out = (x: number) => 1 - (1 - clamp(x)) ** 4
/**
 * De 0 a 1 con un rebote que se apaga, para toques y piezas ligeras. `time` y `peak` usan la misma unidad:
 * llega a `peak` pasándose una parte `bounce` del recorrido.
 */
export const spring = (time: number, peak = 0.3, bounce = 0.08) => {
  if (time <= 0) return 0
  const phase = (Math.PI * time) / peak
  const decay = -Math.log(Math.max(bounce, 1e-4)) / Math.PI
  return 1 - Math.exp(-decay * phase) * (Math.cos(phase) + decay * Math.sin(phase))
}

type Context = CanvasRenderingContext2D

/** Dibuja la imagen recortada para llenar el rectángulo. `zoom` la amplía y `fx`, `fy` eligen el punto que se conserva. */
export function cover(c: Context, image: HTMLImageElement, x: number, y: number, w: number, h: number, zoom = 1, fx = 0.5, fy = 0.5) {
  const scale = Math.max(w / image.width, h / image.height) * zoom
  const sw = w / scale
  const sh = h / scale
  c.drawImage(image, (image.width - sw) * fx, (image.height - sh) * fy, sw, sh, x, y, w, h)
}

export async function fonts(sources: Record<string, string>) {
  for (const [name, url] of Object.entries(sources)) document.fonts.add(await new FontFace(name, `url(${url})`).load())
}

export async function picture(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function pictures<Name extends string>(sources: Record<Name, string>) {
  const entries = await Promise.all(Object.entries<string>(sources).map(async ([name, url]) => [name, await picture(url)] as const))
  return Object.fromEntries(entries) as Record<Name, HTMLImageElement>
}

export interface Line {
  text: string
  size: number
  font: string
  color?: string
  /** Segundos de espera antes de entrar. */
  at?: number
}

/** `rise` sube y gana foco, `mask` sale de detrás de un borde, `punch` cae de golpe y `track` junta las letras. */
export type Entrance = 'rise' | 'mask' | 'punch' | 'track'

export interface Placement {
  x: number
  y: number
  align?: 'center' | 'left'
  entrance?: Entrance
}

/** Texto que entra palabra por palabra, o línea por línea con `track`. `time` y `end` van en segundos. */
export function words(c: Context, lines: Line[], time: number, end: number, { x, y, align = 'center', entrance = 'rise' }: Placement) {
  let order = 0
  let top = y - lines.reduce((sum, line) => sum + line.size * 0.98, 0) / 2
  c.save()
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  for (const { text, size, font, color = '#FAF3E6', at = 0 } of lines) {
    const middle = top + size * 0.49
    c.font = `${size}px ${font}`
    const whole = entrance === 'track'
    const spread = whole ? 0.16 * (1 - out((time - at - 0.07 * order) / 1.1)) : 0
    c.letterSpacing = `${size * (spread - 0.018)}px`
    const space = c.measureText(' ').width
    const parts = (whole ? [text] : text.split(' ')).map(word => ({ word, width: c.measureText(word).width }))
    const width = parts.reduce((sum, part) => sum + part.width, 0) + space * (parts.length - 1)
    let left = align === 'center' ? x - width / 2 : x
    for (const part of parts) {
      const since = time - at - (entrance === 'punch' ? 0.11 : 0.07) * order++
      const enter = out(since / 0.62)
      const leave = io((time - end) / 0.38)
      const alpha = (entrance === 'mask' ? Number(since > 0) : clamp(entrance === 'punch' ? since / 0.07 : enter * 1.3)) * (entrance === 'mask' ? Number(leave < 1) : 1 - leave)
      if (alpha > 0.003) {
        c.save()
        c.globalAlpha = alpha
        c.fillStyle = color
        if (entrance === 'rise') {
          const blur = (1 - enter) * 18 + leave * 14
          if (blur > 0.4) c.filter = `blur(${blur}px)`
          c.fillText(part.word, left, middle + (1 - enter) * size * 0.55 - leave * size * 0.2)
        } else if (entrance === 'mask') {
          c.beginPath()
          c.rect(left - size * 0.1, middle - size * 0.62, part.width + size * 0.2, size * 1.24)
          if (enter < 1 || leave > 0) c.clip()
          c.fillText(part.word, left, middle + (1 - enter - leave) * size * 1.24)
        } else if (entrance === 'punch') {
          const zoom = 1.32 - 0.32 * spring(since, 0.16, 0.1)
          c.translate(left + part.width / 2, middle)
          c.scale(zoom, zoom)
          c.fillText(part.word, -part.width / 2, 0)
        } else c.fillText(part.word, left, middle)
        c.restore()
      }
      left += part.width + space
    }
    top += size * 0.98
  }
  c.restore()
}
