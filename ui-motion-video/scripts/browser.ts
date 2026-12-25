// Abre Chromium con el playwright-core instalado en la carpeta de producción.
import type * as Playwright from 'playwright-core'

export async function openBrowser(folder: string, args: string[]) {
  const path = Bun.resolveSync('playwright-core', folder)
  const { chromium } = (await import(path)) as typeof Playwright
  return chromium.launch({ executablePath: process.env.CHROME, args })
}
