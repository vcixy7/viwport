import { browser, page, shot } from './check.js'
await shot('home')
await page.click('#multi')
await shot('multi')
await page.click('#export')
const d = page.waitForEvent('download')
await page.click('#png')
await (await d).saveAs('results/board.png')
await browser.close()
