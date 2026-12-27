// bun render-device.ts wide|reel salida.mp4 [tiempos…]   Desde la carpeta de producción.
// Con tiempos solo guarda fotogramas y una hoja con todos. FROM y TO limitan los fotogramas, para rehacer un tramo.
// Si un video se corta, el mismo comando continúa donde quedó. Si la escena cambió, empieza de cero.
// DRAFT=1 renderiza un borrador: más rápido y menos nítido, con los mismos planos y tiempos.
// Al terminar un video ejecuta review.ts.
// COVER=1 guarda en su lugar la portada: bun render-device.ts reel portada.png
import { join, resolve } from 'node:path'
import { openGraphics } from './browser.ts'
import { resumable } from './media.ts'
import { serve } from './serve.ts'
import type {} from '../assets/device/timeline.ts'

const [format, output, ...times] = process.argv.slice(2)
if ((format !== 'wide' && format !== 'reel') || !output) throw new Error('render-device.ts wide|reel salida.mp4 [tiempos…]')
const { COVER, DRAFT, FROM = 0, TO = Infinity, SCENE = '.' } = process.env
// La portada siempre sale a calidad completa.
const draft = Boolean(DRAFT) && !COVER
const root = resolve(SCENE)
const used = new Set<string>()
const server = serve(root, 0, path => used.add(path))
const { browser, version, gpu, software } = await openGraphics()
// Sin tarjeta gráfica cada página ya ocupa todos los núcleos. Con ella se decide midiendo.
const fixed = Number(process.env.PAGES ?? (software ? 1 : 0))
const bytes = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
/** Identifica todo lo que decide los fotogramas: archivos cargados, opciones, navegador y tarjeta gráfica. */
async function fingerprint(...options: unknown[]) {
  const hash = new Bun.CryptoHasher('sha256').update(JSON.stringify(options))
  for (const path of [...used].sort()) hash.update(`\n${path}\n`).update(await Bun.file(path).bytes())
  return hash.digest('hex')
}
let reviewable = false
let video: Awaited<ReturnType<typeof resumable>> | undefined
try {
  const open = async () => {
    const page = await browser.newPage()
    await page.goto(`${server.url.href}index.html?f=${format}${draft ? '&draft' : ''}`)
    await page.waitFor('ready')
    await page.evaluate(() => window.ready)
    return page
  }
  const first = await open()
  const duration = await first.evaluate(() => window.duration)
  console.log(duration, gpu, draft ? 'borrador' : '')
  if (COVER) await Bun.write(output, bytes(await first.evaluate(() => window.cover())))
  else {
    const stills = times.length > 0
    const frames = stills ? times.map(Number) : Array.from({ length: Math.round(duration * 30) }, (_, i) => i / 30).slice(Number(FROM), Number(TO))
    if (!stills) {
      const preset = draft ? 'ultrafast' : 'fast'
      const key = await fingerprint(format, draft, duration, FROM, frames.length, preset, version, gpu)
      video = await resumable(resolve(output), { key, total: frames.length, preset })
      if (video.done) console.log(`Continúa en el fotograma ${video.done} de ${frames.length}`)
    }
    const done = video?.done ?? 0
    let pages = [first]
    /** Dibuja un fotograma. No devuelve nada si la tarjeta gráfica se reinició: esa página ya solo da imágenes negras. */
    const shoot = (page: typeof first, time: number, index: number) =>
      page.evaluate(
        async (time, index, total) => {
          await window.draw(time)
          const canvas = document.querySelector('canvas')!
          const shot = canvas.toDataURL('image/jpeg', 0.96)
          // El aviso de la tarjeta gráfica llega como tarea aparte.
          await new Promise(done => setTimeout(done))
          if (window.lost) return
          if (!total) return { shot }
          // Hoja con todos los fotogramas y su segundo, para revisarlos en una sola imagen.
          const store = window as unknown as { sheet?: HTMLCanvasElement }
          const columns = Math.min(total, canvas.width > canvas.height ? 3 : 5)
          const width = canvas.width > canvas.height ? 560 : 340
          const height = Math.round((width * canvas.height) / canvas.width)
          const sheet = (store.sheet ??= Object.assign(document.createElement('canvas'), { width: columns * width, height: Math.ceil(total / columns) * height }))
          const c = sheet.getContext('2d')!
          const [x, y] = [(index % columns) * width, Math.floor(index / columns) * height]
          c.imageSmoothingQuality = 'high'
          c.drawImage(canvas, x, y, width, height)
          c.font = '600 18px sans-serif'
          c.fillStyle = '#000'
          c.fillRect(x, y, 68, 26)
          c.fillStyle = '#fff'
          c.fillText(`${time.toFixed(2)} s`, x + 6, y + 19)
          return { shot, sheet: index === total - 1 ? sheet.toDataURL('image/jpeg', 0.85) : undefined }
        },
        time,
        index,
        stills ? frames.length : 0,
      )
    if (!stills) {
      const more = async (total: number) => {
        while (pages.length < Math.min(total, frames.length - done)) pages.push(await open())
      }
      if (fixed) await more(fixed)
      else if (frames.length - done > 60) {
        // Varias páginas solo ayudan si a la tarjeta gráfica le sobra tiempo. Si no, se estorban y pueden bloquearla.
        await more(2)
        const sample = frames[done + Math.floor((frames.length - done) / 3)]!
        const timed = async (group: typeof pages) => {
          const start = performance.now()
          await Promise.all(group.map(page => shoot(page, sample, 0)))
          return performance.now() - start
        }
        await timed(pages)
        const alone = Math.min(await timed([first]), await timed([first]))
        if ((await timed(pages)) < 1.5 * alone) await more(3)
        else pages.pop()!.close()
      }
    }
    const start = performance.now()
    let failures = 0
    for (let i = done; i < frames.length; ) {
      const shots = await Promise.all(frames.slice(i, i + pages.length).map((time, j) => shoot(pages[j]!, time, i + j)))
      if (shots.some(shot => !shot)) {
        if (++failures > 3) throw new Error('La tarjeta gráfica se reinicia una y otra vez. Cierra otros programas que la usen y repite con PAGES=1')
        const fewer = Math.ceil(pages.length / 2)
        console.log(`La tarjeta gráfica se reinició. Repite desde el fotograma ${i} con ${fewer} página${fewer > 1 ? 's' : ''}`)
        for (const page of pages) page.close()
        await Bun.sleep(1000)
        pages = await Promise.all(Array.from({ length: fewer }, open))
        // La hoja se perdió con la página.
        if (stills) i = 0
        continue
      }
      for (const [j, result] of shots.entries()) {
        if (video) await video.write(bytes(result!.shot))
        else await Bun.write(`${output}${String(i + j).padStart(3, '0')}.jpg`, bytes(result!.shot))
        if (result!.sheet) {
          await Bun.write(`${output}sheet.jpg`, bytes(result!.sheet))
          console.log(`${output}sheet.jpg`)
        }
      }
      const before = i - done
      i += shots.length
      const passed = (performance.now() - start) / 1000
      // Un aviso al principio, con el tiempo que falta, y luego uno cada 150 fotogramas.
      if (!stills && (Math.floor(before / 150) < Math.floor((i - done) / 150) || (before < 15 && i - done >= 15))) console.log(`${i}/${frames.length}, ${passed.toFixed(0)} s, faltan ${((passed / (i - done)) * (frames.length - i)).toFixed(0)} s`)
    }
    await video?.close()
    video = undefined
    reviewable = !stills
  }
} finally {
  video?.kill()
  await browser.close()
  await server.stop(true)
}

if (reviewable) await Bun.spawn([process.execPath, join(import.meta.dir, 'review.ts'), output], { stdin: 'ignore', stdout: 'inherit', stderr: 'inherit' }).exited
