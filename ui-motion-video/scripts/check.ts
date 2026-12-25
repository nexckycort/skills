// bun check.ts [carpeta]   Comprueba que Chromium arranca y con qué dibuja. Lo usa setup.sh.
import { openGraphics } from './browser.ts'

try {
  const { browser, gpu, software } = await openGraphics(process.argv[2] ?? '.')
  console.log(`Chromium ${browser.version()}  ${gpu}`)
  if (software) console.log('Aviso: no hay tarjeta gráfica disponible. Funciona, pero el render será mucho más lento.')
  await browser.close()
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  // Playwright añade decenas de líneas de registro: basta con la biblioteca que falta.
  console.error(message.match(/error while loading shared libraries: .*/)?.[0] ?? message.split('\n').slice(0, 12).join('\n'))
  process.exit(1)
}
