// Ejemplo con dos aparatos: algo se crea en el teléfono, se despega y aparece en la web. Vale en horizontal y vertical.
import { createBrowser } from './browser.ts'
import { createStage } from './engine.ts'
import { box, clamp, fonts, io, mix, paragraph, spring, statusBar, text, touch } from './motion.ts'
import { createPhone } from './phone.ts'
import { timeline } from './timeline.ts'

const beat = 0.5
const color = { page: '#F7F5F1', card: '#FFFFFF', ink: '#1D1A22', soft: '#7D7887', line: '#E9E5DE', accent: '#7A4DFF', light: '#C9B6FF' }
const wide = new URLSearchParams(location.search).get('f') !== 'reel'
const scale = 3
const surface = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = height * scale
  return canvas
}
const pocket = surface(390, 844)
const desk = surface(1280, 800)
const p = pocket.getContext('2d')!
const d = desk.getContext('2d')!
const { g, VH, add, only, render3D, headline } = createStage({ canvas: document.querySelector('canvas')!, wide, wall: '#3a2478', seed: 9, float: 0.5 })
const phone = add(createPhone, pocket, scale)
const browser = add(createBrowser({ address: 'tuproducto.com', title: 'Tu producto', dark: false, font: 'Label' }), desk, scale)

/** Partes de cada pantalla, en puntos. Las usan el dibujo, la cámara y los paneles. */
const areas = {
  button: { x: 24, y: 420, width: 342, height: 58 },
  note: { x: 24, y: 520, width: 342, height: 190 },
  /** La tarjeta que llega a la web, y ella con sus vecinas. */
  arrival: { x: 232, y: 150, width: 320, height: 190 },
  board: { x: 212, y: 40, width: 700, height: 540 },
}
const created = phone.panel({ ...areas.note, radius: 24 }, color.page)
const received = browser.panel({ ...areas.arrival, radius: 24 }, color.page)
const idea = 'La idea llega cuando dejas de buscarla.'

/** La misma tarjeta en los dos aparatos: así se reconoce al pasar de uno a otro. */
function card(c: CanvasRenderingContext2D, x: number, y: number, width: number, note: string, when: string, fresh: boolean) {
  box(c, x, y, width, 190, 24, color.card)
  box(c, x + 24, y + 26, 34, 8, 4, fresh ? color.accent : color.line)
  paragraph(c, note, x + 24, y + 72, width - 48, 30, '22px Strong', color.ink)
  text(c, when, x + 24, y + 164, '15px Label', color.soft)
}

/** Teléfono. `since` son los segundos desde el toque. */
function drawPhone(since: number) {
  const c = p
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.fillStyle = color.page
  c.fillRect(0, 0, 390, 844)
  statusBar(c, 390, color.ink, 'Label')
  text(c, 'Nueva idea', 24, 102, '30px Strong', color.ink)
  box(c, 24, 132, 342, 260, 24, color.card)
  paragraph(c, idea, 48, 184, 294, 38, '27px Label', color.ink)
  const { x, y, width, height } = areas.button
  const press = 1 - 0.04 * clamp(1 - Math.abs(since) / 0.14)
  box(c, x + (width * (1 - press)) / 2, y + (height * (1 - press)) / 2, width * press, height * press, 29, color.accent)
  text(c, 'Guardar', 195, y + 36, '18px Strong', '#FFFFFF', 'center')
  const enter = clamp(spring(since - 0.3, 0.35, 0.05))
  c.globalAlpha = enter
  card(c, areas.note.x, areas.note.y + 40 * (1 - enter), areas.note.width, idea, 'Ahora', true)
  c.globalAlpha = 1
  touch(c, 262, y + 31, since)
}

/** Web. `since` son los segundos desde que llega la tarjeta: entra primera y empuja a las demás. */
function drawWeb(since: number) {
  const c = d
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.fillStyle = color.page
  c.fillRect(0, 0, 1280, 800)
  box(c, 0, 0, 200, 800, 0, color.card)
  box(c, 24, 30, 28, 28, 8, color.accent)
  text(c, 'Producto', 62, 51, '21px Strong', color.ink)
  for (const [i, label] of ['Ideas', 'Proyectos', 'Archivo'].entries()) text(c, label, 32, 122 + i * 48, i ? '17px Label' : '17px Strong', i ? color.soft : color.ink)
  text(c, 'Tus ideas', 232, 84, '34px Strong', color.ink)
  const push = io(since / 0.5)
  const columns = [
    [['Un cuaderno por proyecto.', 'Ayer'], ['Preguntar antes de diseñar.', 'Lunes']],
    [['Menos pasos, más calma.', 'Hoy, 9:20'], ['Probar con cinco personas.', 'Martes'], ['Guardar los descartes.', 'Lunes']],
    [['Nombrar bien es la mitad.', 'Ayer'], ['El color, al final.', 'Domingo'], ['Volver a la primera nota.', 'Sábado']],
  ] as const
  for (const [i, column] of columns.entries())
    for (const [j, [note, when]] of column.entries()) card(c, 232 + i * 344, 150 + (j + (i ? 0 : push)) * 214, 320, note, when, false)
  c.globalAlpha = io((since - 0.2) / 0.35)
  if (c.globalAlpha) card(c, areas.arrival.x, areas.arrival.y, areas.arrival.width, idea, 'Ahora, desde tu teléfono', true)
  c.globalAlpha = 1
}

/** Segundo del toque, y segundo en que la tarjeta entra en la web. */
const tap = 1.1
const arrive = 0.45

/** El toque de cerca y la tarjeta que se despega. */
function create(b: number) {
  const seconds = b * beat
  only(phone)
  drawPhone(seconds - tap)
  render3D(time => {
    phone.pose(
      [
        [0, ...phone.frame(areas.button, { margin: 24, turn: [-10, -20, 4] })],
        [1.15, ...phone.frame(areas.button, { margin: 34, turn: [-8, -13, 3] })],
        [2, ...phone.frame(areas.note, { margin: 26, turn: [-4, 10, -1] })],
        [3.5, ...phone.frame(areas.note, { margin: 18, turn: [-3, 17, -2] })],
      ],
      time,
      { rest: 'end' },
    )
    created.lift(0.13 * spring(time - 2, 0.45, 0.08))
  }, seconds)
  headline([{ text: 'Guárdala', font: 'Title' }, { text: 'aquí.', scale: 1.12, font: 'TitleItalic', color: color.light, at: 0.2 }], seconds + 0.1, 3.2)
}

/** La misma tarjeta entra en la web, y la cámara se aleja hasta la página entera. */
function receive(b: number) {
  const seconds = b * beat
  only(browser)
  drawWeb(seconds - arrive)
  render3D(time => {
    browser.pose(
      [
        [0, ...browser.frame(areas.arrival, { margin: 60, turn: [-5, -18, 2] })],
        [1.5, ...browser.frame(areas.board, { turn: [-3, -12, 1] })],
        [3, ...browser.frame(null, { turn: [0, -6, 0] })],
      ],
      time,
      { rest: 'end' },
    )
    // Se levanta cuando ya es la tarjeta nueva: antes, en ese sitio está la que empuja.
    received.lift(0.1 * io((time - arrive - 0.5) / 0.3) * (1 - io((time - arrive - 1.1) / 0.5)))
  }, seconds)
  headline([{ text: 'Encuéntrala', font: 'Title' }, { text: 'en tu web.', scale: 1.12, font: 'TitleItalic', color: color.light, at: 0.25 }], seconds - 0.1, 2.8)
}

/** La ventana baja y deja el nombre sobre la misma pared, sin un corte a un fondo claro. */
function closing(b: number) {
  const seconds = b * beat
  only(browser)
  drawWeb(9)
  const [point, place, size, turn] = browser.frame(null, { turn: [0, -6, 0] })
  render3D(time => browser.pose([[0, point, place, size, turn], [0.8, point, [place[0], place[1] - VH * mix(1.1, 1.3, Number(wide))], size, [-26, -14, 4]]], time, { rest: 'both' }), seconds)
  headline([{ text: 'Tu producto', font: 'TitleItalic' }, { text: 'Una promesa corta.', scale: 0.36, font: 'Label', color: color.light, at: 0.25 }], seconds - 0.4, Infinity, { center: true })
}

timeline(g, beat, [
  [create, 7],
  [receive, 6],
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
