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

/** Rectángulo redondeado relleno, en las unidades del lienzo. */
export function box(c: Context, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}

/** Una línea de texto. `y` es su línea base. */
export function text(c: Context, value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  c.font = font
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.fillText(value, x, y)
}

/** Texto que salta de línea al llegar a `width`. Devuelve la línea base que seguiría. */
export function paragraph(c: Context, value: string, x: number, y: number, width: number, leading: number, font: string, color: string) {
  c.font = font
  let line = ''
  for (const word of value.split(' ')) {
    const longer = line ? `${line} ${word}` : word
    if (line && c.measureText(longer).width > width) {
      text(c, line, x, y, font, color)
      line = word
      y += leading
    } else line = longer
  }
  text(c, line, x, y, font, color)
  return y + leading
}

/** Hora, cobertura y batería sin marca. `w` es el ancho de la pantalla. Ocupa los primeros 47 puntos. */
export function statusBar(c: Context, w: number, ink: string, font = 'sans-serif', time = '9:41') {
  text(c, time, 34, 33, `600 16px ${font}`, ink)
  for (let i = 0; i < 4; i++) box(c, w - 84 + i * 5, 29 - i * 2.5, 3.4, 4 + i * 2.5, 1, ink)
  c.beginPath()
  c.roundRect(w - 56.5, 20.5, 24, 12, 3.6)
  c.lineWidth = 1
  c.strokeStyle = ink
  c.stroke()
  box(c, w - 54.5, 22.5, 17, 8, 2, ink)
  box(c, w - 31, 24.5, 1.8, 4, 1, ink)
}

/** Dedo que toca la pantalla: llega, presiona en el segundo 0 y se va con una onda. `hold` son los segundos que sigue apoyado, para arrastrar moviendo `x`, `y`. Se dibuja al final, en puntos. */
export function touch(c: Context, x: number, y: number, since: number, hold = 0) {
  const near = io((since + 0.4) / 0.3)
  const gone = io((since - hold - 0.14) / 0.3)
  if (near <= 0 || gone >= 1) return
  const press = 1 - 0.2 * Math.max(0, 1 - Math.abs(since) / 0.13)
  const circle = (radius: number, alpha: number) => {
    c.globalAlpha = alpha
    c.beginPath()
    c.arc(x, y, radius, 0, 7)
  }
  c.save()
  // Disco oscuro con aro blanco y borde fino: se distingue sobre cualquier color.
  const ring = (radius: number, alpha: number) => {
    for (const [color, width, strength] of [['#141820', 5, 0.35], ['#FFFFFF', 3, 1]] as const) {
      circle(radius, alpha * strength)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
  }
  const radius = 24 * press * (1.4 - 0.4 * near)
  c.fillStyle = '#141820'
  circle(radius, 0.3 * near * (1 - gone))
  c.fill()
  ring(radius, near * (1 - gone))
  const wave = clamp(since / 0.45)
  if (wave > 0 && wave < 1) ring(24 + 30 * out(wave), 0.8 * (1 - wave))
  c.restore()
}

/** Flecha del ratón, que presiona en el segundo 0 con una onda. Se dibuja al final de la página, en puntos. */
export function pointer(c: Context, x: number, y: number, since: number, size = 30) {
  const wave = clamp(since / 0.45)
  c.save()
  if (wave > 0 && wave < 1) {
    c.globalAlpha = 0.8 * (1 - wave)
    c.strokeStyle = '#FFFFFF'
    c.lineWidth = 3
    c.beginPath()
    c.arc(x, y, 8 + 28 * out(wave), 0, 7)
    c.stroke()
    c.globalAlpha = 1
  }
  c.translate(x, y)
  const press = (size / 20) * (1 - 0.14 * Math.max(0, 1 - Math.abs(since) / 0.12))
  c.scale(press, press)
  c.shadowColor = 'rgba(0,0,0,.35)'
  c.shadowBlur = 12
  c.shadowOffsetY = 5
  const arrow = new Path2D('M0 0V17L4.2 13.2L7 19.6L9.8 18.4L7 12.2H12.6Z')
  c.fillStyle = '#16181D'
  c.fill(arrow)
  c.shadowColor = 'transparent'
  c.strokeStyle = '#FFFFFF'
  c.lineWidth = 1.4
  c.lineJoin = 'round'
  c.stroke(arrow)
  c.restore()
}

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
  /** Distancia entre líneas, en partes de su tamaño. */
  leading?: number
}

/** Texto que entra palabra por palabra, o línea por línea con `track`. `time` y `end` van en segundos. */
export function words(c: Context, lines: Line[], time: number, end: number, { x, y, align = 'center', entrance = 'rise', leading = 0.98 }: Placement) {
  let order = 0
  let top = y - lines.reduce((sum, line) => sum + line.size * leading, 0) / 2
  c.save()
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  for (const { text, size, font, color = '#FAF3E6', at = 0 } of lines) {
    const middle = top + (size * leading) / 2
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
    top += size * leading
  }
  c.restore()
}
