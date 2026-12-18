import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const standalone = readFileSync('dist/Doctor-Doom.html')
assert.ok(standalone.includes('id="licenses"'))
assert.deepEqual(readFileSync('dist/Doctor-Doom.glb'), readFileSync('downloads/Doctor-Doom.glb'))
const executablePath =
  process.env.CHROME_PATH ||
  ['/usr/bin/chromium', '/usr/bin/google-chrome', chromium.executablePath()].find((path) =>
    existsSync(path),
  )
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const errors = []
const server = createServer((req, res) => {
  if (req.url !== '/Doctor-Doom.html') {
    errors.push(req.url)
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(standalone)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 480 } })
  page.setDefaultTimeout(120000)
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 400))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('request', (req) => {
    if (!req.url().includes('/Doctor-Doom.html') && /^http/.test(req.url())) errors.push(req.url())
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/Doctor-Doom.html', {
    waitUntil: 'domcontentloaded',
  })
  await page.context().setOffline(true)
  console.log('Loaded file, offline mode enabled')
  await page.click('nav [data-go=settings]')
  await page.selectOption('#quality', 'Low')
  await page.keyboard.press('Escape')
  await page.click('nav [data-go=story]')
  await page.click('.leaf .action')
  await page.waitForFunction(() => document.querySelector('.quest b')?.textContent.includes('Werner'))
  await page.keyboard.press('p')
  await page.click('dialog [data-go=home]')
  assert.equal(await page.evaluate(() => localStorage.getItem('cinderfall')), null)
  await page.click('nav [data-go=play]')
  await page.waitForSelector('#hud')
  await page.waitForFunction(() => document.querySelector('.quest b')?.textContent === 'Fallen Gate')
  await page.keyboard.press('p')
  await page.waitForSelector('dialog[open]')
  assert.match(await page.locator('dialog').innerText(), /Resume/)
  assert.deepEqual(errors, [])
  console.log(
    'Story and open world start and pause offline with no external requests. The GLB matches the verified model.',
  )
} finally {
  server.close()
  await browser.close()
}
