// bun render-device.ts wide|reel salida.mp4 [tiempos…]   Desde la carpeta de producción.
// Con tiempos solo guarda fotogramas. FROM y TO limitan los fotogramas, para rehacer un tramo.
// COVER=1 guarda en su lugar la portada: bun render-device.ts reel portada.png
import { resolve } from 'node:path'
import { openBrowser } from './browser.ts'
import { encoder } from './media.ts'
import { serve } from './serve.ts'
import type {} from '../assets/device/timeline.ts'

const [format, output, ...times] = process.argv.slice(2)
if ((format !== 'wide' && format !== 'reel') || !output) throw new Error('render-device.ts wide|reel salida.mp4 [tiempos…]')
const { CHROME: _, COVER, FROM = 0, TO = Infinity, PAGES = 3, GL = '--use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu', SCENE = '.' } = process.env
const root = resolve(SCENE)
const server = serve(root)
const browser = await openBrowser(root, GL.split(' '))
const bytes = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
let video: ReturnType<typeof encoder> | undefined
try {
  const open = async () => {
    const page = await browser.newPage()
    page.on('pageerror', error => console.error('PAGE', error.message))
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) console.error(message.text().slice(0, 400))
    })
    await page.goto(`${server.url.href}index.html?f=${format}`)
    await page.waitForFunction(() => window.ready)
    await page.evaluate(() => window.ready)
    return page
  }
  const first = await open()
  const [duration, gpu] = await first.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return [window.duration, info ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'GPU desconocida'] as const
  })
  console.log(duration, gpu)
  if (COVER) await Bun.write(output, bytes(await first.evaluate(() => window.cover())))
  else {
    const stills = times.length > 0
    const frames = stills ? times.map(Number) : Array.from({ length: Math.round(duration * 30) }, (_, i) => i / 30).slice(Number(FROM), Number(TO))
    const pages = [first, ...(await Promise.all(Array.from({ length: stills ? 0 : Number(PAGES) - 1 }, open)))]
    if (!stills) video = encoder(output)
    const start = performance.now()
    for (let i = 0; i < frames.length; i += pages.length) {
      const shots = await Promise.all(
        frames.slice(i, i + pages.length).map((time, j) =>
          pages[j]!.evaluate(time => {
            window.draw(time)
            return document.querySelector('canvas')!.toDataURL('image/jpeg', 0.96)
          }, time),
        ),
      )
      for (const [j, shot] of shots.entries()) {
        if (video) await video.write(bytes(shot))
        else await Bun.write(`${output}${String(i + j).padStart(3, '0')}.jpg`, bytes(shot))
      }
      if (i % 150 < pages.length) console.log(i, `${((performance.now() - start) / 1000).toFixed(0)}s`)
    }
    await video?.close()
    video = undefined
  }
} finally {
  video?.kill()
  await browser.close()
  await server.stop(true)
}
