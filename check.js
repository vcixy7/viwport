import { mkdirSync } from 'node:fs'
mkdirSync('results', { recursive: true })
import { chromium } from 'playwright'
export const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
export const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
})
page.on('pageerror', (err) => {
  console.error(err)
  process.exitCode = 1
})
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type()))
    console.log(m.text().slice(0, 300))
})
await page.goto(process.env.APP || 'http://localhost:3000')
await page.waitForSelector('#ref[src]')
await page.waitForTimeout(800)
export async function shot(name) {
  await page.screenshot({ path: 'results/' + name + '.png' })
}
