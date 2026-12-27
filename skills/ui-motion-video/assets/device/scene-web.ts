// Ejemplo para un producto web: gancho, un clic que cambia la página, detalle del resultado y cierre. Vale en horizontal y vertical.
import { createBrowser } from './browser.ts'
import { createStage } from './engine.ts'
import { box, clamp, fonts, io, mix, pointer, spring, text } from './motion.ts'
import { timeline } from './timeline.ts'

const beat = 0.5
const color = { page: '#F6F6F4', card: '#FFFFFF', ink: '#1B1D22', soft: '#767B86', line: '#E6E6E1', accent: '#1F9D6B', light: '#8FE3BF' }
const wide = new URLSearchParams(location.search).get('f') !== 'reel'
const scale = 3
const page = { width: 1280, height: 800 }
const ui = document.createElement('canvas')
ui.width = page.width * scale
ui.height = page.height * scale
const c = ui.getContext('2d')!
const { g, VH, add, render3D, headline } = createStage({ canvas: document.querySelector('canvas')!, wide, wall: '#17523b', seed: 5, float: 0.5 })
const browser = add(createBrowser({ address: 'tuproducto.com', title: 'Tu producto', dark: false, font: 'Label' }), ui, scale)

/** Partes de la página, en puntos. Las usan el dibujo, la cámara y los paneles. */
const areas = {
  button: { x: 1080, y: 28, width: 168, height: 52 },
  main: { x: 232, y: 108, width: 680, height: 660 },
  first: { x: 936, y: 108, width: 312, height: 200 },
  second: { x: 936, y: 332, width: 312, height: 200 },
  /** Lo que se ve mientras llega el clic. */
  click: { x: 900, y: 0, width: 380, height: 330 },
  /** Las dos cifras juntas. */
  figures: { x: 916, y: 88, width: 352, height: 464 },
}
const cards = (['first', 'second'] as const).map(name => browser.panel({ ...areas[name], radius: 22 }, color.page))
const before = [0.35, 0.72, 0.28, 0.6, 0.22, 0.5, 0.3]
const after = [0.3, 0.38, 0.46, 0.56, 0.67, 0.79, 0.92]

/** Página del producto, en puntos. `since` son los segundos desde el clic: todo lo que cambia sale de él. */
function drawUI(since: number) {
  // Empieza cuando la cámara ya se aleja, para que el cambio se vea entero.
  const value = io((since - 0.35) / 1.1)
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.fillStyle = color.page
  c.fillRect(0, 0, page.width, page.height)

  box(c, 0, 0, 200, page.height, 0, color.card)
  box(c, 24, 30, 28, 28, 8, color.accent)
  text(c, 'Producto', 62, 51, '21px Strong', color.ink)
  for (const [i, label] of ['Resumen', 'Equipo', 'Pedidos', 'Informes'].entries()) {
    const top = 96 + i * 52
    if (!i) box(c, 16, top, 168, 42, 12, color.page)
    box(c, 32, top + 14, 14, 14, 4, i ? color.line : color.accent)
    text(c, label, 60, top + 27, i ? '17px Label' : '17px Strong', i ? color.soft : color.ink)
  }
  text(c, 'Resumen', 232, 66, '32px Strong', color.ink)

  const button = areas.button
  const press = 1 - 0.05 * clamp(1 - Math.abs(since) / 0.13)
  const w = button.width * press
  const h = button.height * press
  box(c, button.x + (button.width - w) / 2, button.y + (button.height - h) / 2, w, h, 26, color.accent)
  text(c, 'Ordenar', button.x + button.width / 2, button.y + 33, '19px Strong', '#FFFFFF', 'center')

  const main = areas.main
  box(c, main.x, main.y, main.width, main.height, 22, color.card)
  text(c, 'Esta semana', main.x + 28, main.y + 46, '20px Strong', color.ink)
  const base = main.y + main.height - 64
  for (const [i, day] of ['L', 'M', 'X', 'J', 'V', 'S', 'D'].entries()) {
    const x = main.x + 40 + i * 88
    const height = 480 * mix(before[i]!, after[i]!, value)
    box(c, x, base - height, 60, height, 14, i === 6 ? color.accent : color.line)
    text(c, day, x + 30, base + 34, '17px Label', color.soft, 'center')
  }

  for (const [name, title, from, to, unit] of [['first', 'Completado', 38, 92, ' %'], ['second', 'Retraso medio', 46, 12, ' min']] as const) {
    const { x, y, width } = areas[name]
    box(c, x, y, width, 200, 22, color.card)
    text(c, title, x + 24, y + 44, '19px Label', color.soft)
    text(c, `${Math.round(mix(from, to, value))}${unit}`, x + 24, y + 116, '62px Strong', color.ink)
    box(c, x + 24, y + 150, width - 48, 12, 6, color.line)
    box(c, x + 24, y + 150, ((width - 48) * mix(from, to, value)) / 100, 12, 6, color.accent)
  }

  const arrive = io((since + 1) / 0.85)
  pointer(c, mix(960, button.x + button.width * 0.68, arrive), mix(300, button.y + 34, arrive), since)
}

/** Segundo del clic dentro del primer plano. */
const click = 1.3
/** El botón de cerca, el clic y la página entera mientras cambia. */
function action(b: number) {
  const seconds = b * beat
  drawUI(seconds - click)
  render3D(
    time =>
      browser.pose(
        [
          [0, ...browser.frame(areas.click, { turn: [-8, -20, 3] })],
          [1.35, ...browser.frame(areas.click, { fill: 1.05, turn: [-6, -14, 2] })],
          [2.2, ...browser.frame(null, { turn: [3, -16, 0] })],
          [4, ...browser.frame(null, { fill: 1.02, turn: [1, -8, 0] })],
        ],
        time,
        { rest: 'end' }, // El plano siguiente continúa desde esta pose.
      ),
    seconds,
  )
  headline([{ text: 'Un clic.', font: 'Strong' }, { text: 'Todo en orden.', font: 'Strong', color: color.light, at: click + 0.3 }], seconds + 0.1, 3.75)
}

/** Las cifras se despegan de la página. */
function detail(b: number) {
  const seconds = b * beat
  drawUI(9)
  render3D(time => {
    browser.pose(
      [
        [0, ...browser.frame(null, { fill: 1.02, turn: [1, -8, 0] })],
        [1.1, ...browser.frame(areas.figures, { turn: [-5, -18, 2] })],
        [2.5, ...browser.frame(areas.figures, { fill: 1.04, turn: [-3, -12, 1] })],
      ],
      time,
      { rest: 'both' },
    )
    cards.forEach((card, i) => card.lift(0.07 * spring(time - 0.5 - i * 0.15, 0.45, 0.08)))
  }, seconds)
  headline([{ text: 'Del caos', font: 'Strong' }, { text: 'al 92 %.', font: 'Strong', color: color.light, at: 0.15 }], seconds - 0.25, 2.1)
}

/** La ventana baja y deja el nombre sobre la misma pared, sin un corte a un fondo claro. */
function closing(b: number) {
  const seconds = b * beat
  drawUI(9)
  const [point, place, size, turn] = browser.frame(areas.figures, { fill: 1.04, turn: [-3, -12, 1] })
  render3D(time => {
    browser.pose([[0, point, place, size, turn], [0.9, point, [place[0], place[1] - VH * 2], size, [-26, -20, 4]]], time, { rest: 'both' })
    cards.forEach(card => card.lift(0.07 * (1 - io(time / 0.4))))
  }, seconds)
  headline([{ text: 'Tu producto', font: 'Strong' }, { text: 'Una promesa corta.', scale: 0.4, font: 'Label', color: color.light, at: 0.25 }], seconds - 0.4, Infinity, { center: true })
}

timeline(g, beat, [
  [action, 8],
  [detail, 5],
  [closing, 4],
])

window.ready = (async () => {
  // Cualquier fuente de Fontsource: ./motion bun add @fontsource/NOMBRE. Los archivos son NOMBRE-latin-PESO-normal|italic.woff2.
  const file = (name: string, style: string) => `node_modules/@fontsource/${name}/files/${name}-latin-${style}.woff2`
  await fonts({ Label: file('inter', '500-normal'), Strong: file('inter', '700-normal') })
  await window.draw(0)
})()
