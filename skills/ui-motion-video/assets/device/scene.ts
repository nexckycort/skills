// Ejemplo para una app móvil: gancho, un toque que cambia la pantalla, detalle del resultado y cierre. Vale en horizontal y vertical.
import { createStage } from './engine.ts'
import { box, clamp, fonts, io, mix, spring, statusBar, text, touch } from './motion.ts'
import { createPhone } from './phone.ts'
import { timeline } from './timeline.ts'

const beat = 0.5
const color = { page: '#F5F6F8', card: '#FFFFFF', ink: '#14171F', soft: '#7A8090', line: '#E4E7EC', accent: '#2F6BFF', light: '#9DBBFF' }
const wide = new URLSearchParams(location.search).get('f') !== 'reel'
const scale = 3
const ui = document.createElement('canvas')
ui.width = 390 * scale
ui.height = 844 * scale
const c = ui.getContext('2d')!
const { g, VH, add, render3D, headline } = createStage({ canvas: document.querySelector('canvas')!, wide, wall: '#1d3a78', seed: 3, float: 0.5 })
const phone = add(createPhone, ui, scale)

/** Partes de la pantalla, en puntos. Las usan el dibujo, la cámara y los paneles. */
const areas = {
  summary: { x: 20, y: 120, width: 350, height: 250 },
  first: { x: 20, y: 432, width: 350, height: 72 },
  button: { x: 20, y: 744, width: 350, height: 60 },
}
const summary = phone.panel({ ...areas.summary, radius: 28 }, color.page)

/** Pantalla del producto, en puntos. `since` son los segundos desde el toque: todo lo que cambia sale de él. */
function drawUI(since: number) {
  // Empieza cuando la cámara ya se aleja, para que se vea el estado anterior y el cambio entero.
  const value = io((since - 0.35) / 1)
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.fillStyle = color.page
  c.fillRect(0, 0, 390, 844)
  statusBar(c, 390, color.ink, 'Label')
  text(c, 'Hoy', 20, 96, '30px Strong', color.ink)

  const { x, y, width, height } = areas.summary
  box(c, x, y, width, height, 28, color.card)
  text(c, 'Completado', x + 24, y + 42, '16px Label', color.soft)
  text(c, `${Math.round(mix(60, 80, value))} %`, x + 24, y + 124, '72px Strong', color.ink)
  text(c, `${since < 0.85 ? 3 : 4} de 5 tareas`, x + 24, y + 164, '17px Label', color.soft)
  box(c, x + 24, y + 200, width - 48, 12, 6, color.line)
  box(c, x + 24, y + 200, (width - 48) * mix(0.6, 0.8, value), 12, 6, color.accent)

  text(c, 'Actividad', 20, 414, '18px Strong', color.ink)
  // La fila nueva entra arriba y empuja a las demás.
  const enter = clamp(spring(since - 0.6, 0.3, 0.05), 0, 1.05)
  const rows = [['Enviar propuesta', 'Ahora'], ['Llamar a Lucía', '11:20'], ['Revisar contrato', '9:45']] as const
  for (const [i, [name, time]] of rows.entries()) {
    c.globalAlpha = i ? 1 : clamp(enter)
    const top = areas.first.y + (i ? (i - 1 + enter) * 84 : (enter - 1) * 30)
    box(c, 20, top, 350, 72, 20, color.card)
    box(c, 38, top + 22, 28, 28, 14, i ? color.line : color.accent)
    text(c, '✓', 52, top + 42, '16px Strong', i ? color.soft : '#FFFFFF', 'center')
    text(c, name, 82, top + 43, '17px Label', color.ink)
    text(c, time, 350, top + 43, '14px Label', color.soft, 'right')
  }
  c.globalAlpha = 1

  const button = areas.button
  const press = 1 - 0.04 * clamp(1 - Math.abs(since) / 0.14)
  const w = button.width * press
  const h = button.height * press
  box(c, button.x + (button.width - w) / 2, button.y + (button.height - h) / 2, w, h, 30, color.accent)
  text(c, 'Completar tarea', 195, button.y + 37, '18px Strong', '#FFFFFF', 'center')
  touch(c, 262, button.y + 32, since)
}

/** Segundo del toque dentro del primer plano. */
const tap = 1.6
/** El botón de cerca, el toque y el teléfono entero con el resultado. */
function action(b: number) {
  const seconds = b * beat
  drawUI(seconds - tap)
  render3D(
    time =>
      phone.pose(
        [
          [0, ...phone.frame(areas.button, { margin: 20, turn: [-14, -22, 5] })],
          [1.5, ...phone.frame(areas.button, { margin: 40, turn: [-10, -14, 3] })],
          [2.6, ...phone.frame(null, { turn: [3, -12, 0] })],
          [4, ...phone.frame(null, { fill: 1.03, turn: [0, 8, 0] })],
        ],
        time,
        { rest: 'end' }, // El plano siguiente continúa desde esta pose.
      ),
    seconds,
  )
  headline([{ text: 'Un toque.', font: 'Title' }, { text: 'Hecho.', scale: 1.12, font: 'TitleItalic', color: color.light, at: tap - 0.1 }], seconds + 0.1, 3.75)
}

/** El resultado se despega de la pantalla. */
function detail(b: number) {
  const seconds = b * beat
  drawUI(9)
  render3D(time => {
    phone.pose(
      [
        [0, ...phone.frame(null, { fill: 1.03, turn: [0, 8, 0] })],
        [1.1, ...phone.frame(areas.summary, { margin: 24, turn: [-8, 20, -3] })],
        [2.5, ...phone.frame(areas.summary, { margin: 20, turn: [-5, 13, -2] })],
      ],
      time,
      { rest: 'both' },
    )
    summary.lift(0.12 * spring(time - 0.5, 0.45, 0.08))
  }, seconds)
  headline([{ text: 'Tu día,', font: 'Title' }, { text: 'al día.', scale: 1.12, font: 'TitleItalic', color: color.light, at: 0.15 }], seconds - 0.25, 2.1)
}

/** El teléfono baja y deja el nombre sobre la misma pared, sin un corte a un fondo claro. */
function closing(b: number) {
  const seconds = b * beat
  drawUI(9)
  const [point, place, size, turn] = phone.frame(areas.summary, { margin: 20, turn: [-5, 13, -2] })
  render3D(time => {
    phone.pose([[0, point, place, size, turn], [0.9, point, [place[0], place[1] - VH * 1.5], size, [-30, 20, -8]]], time, { rest: 'both' })
    summary.lift(0.12 * (1 - io(time / 0.4)))
  }, seconds)
  headline([{ text: 'Tu producto', font: 'TitleItalic' }, { text: 'Una promesa corta.', scale: 0.4, font: 'Label', color: color.light, at: 0.25 }], seconds - 0.4, Infinity, { center: true })
}

timeline(g, beat, [
  [action, 8],
  [detail, 5],
  [closing, 4],
])

window.ready = (async () => {
  // Cualquier fuente de Fontsource: ./motion bun add @fontsource/NOMBRE. Los archivos son NOMBRE-latin-PESO-normal|italic.woff2.
  const file = (name: string, style: string) => `node_modules/@fontsource/${name}/files/${name}-latin-${style}.woff2`
  await fonts({
    Title: file('instrument-serif', '400-normal'),
    TitleItalic: file('instrument-serif', '400-italic'),
    Label: file('inter', '500-normal'),
    Strong: file('inter', '700-normal'),
  })
  await window.draw(0)
})()
