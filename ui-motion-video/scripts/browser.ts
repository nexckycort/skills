// Abre Chromium con el playwright-core instalado en la carpeta de producción.
import type * as Playwright from 'playwright-core'

export async function openBrowser(folder: string, args: string[]) {
  const path = Bun.resolveSync('playwright-core', folder)
  const { chromium } = (await import(path)) as typeof Playwright
  return chromium.launch({ executablePath: process.env.CHROME, args })
}

/** Navegador con WebGL 2. Usa la tarjeta gráfica y, si no hay, dibuja con el procesador. GL cambia las opciones. */
export async function openGraphics(folder: string) {
  const angle = process.platform === 'darwin' ? 'metal' : 'gl-egl'
  const hardware = `--use-angle=${angle} --ignore-gpu-blocklist --enable-gpu`
  const options = process.env.GL ? [process.env.GL] : [hardware, '--use-angle=swiftshader --enable-unsafe-swiftshader']
  for (const option of options) {
    const browser = await openBrowser(folder, option.split(' '))
    const page = await browser.newPage()
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      return gl && String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    })
    await page.close()
    if (gpu) return { browser, gpu, software: /swiftshader|llvmpipe/i.test(gpu) }
    await browser.close()
  }
  throw new Error('Chromium no ofrece WebGL 2 en este equipo')
}
