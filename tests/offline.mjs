import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { readFileSync, existsSync } from 'node:fs'
import { unzipSync } from 'fflate'
import assert from 'node:assert/strict'
const files = unzipSync(readFileSync('dist/Doctor-Doom.zip'))
assert.equal(Buffer.compare(files['Doctor-Doom.html'], readFileSync('dist/Doctor-Doom.html')), 0)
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
  res.end(Buffer.from(files['Doctor-Doom.html']))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 480 } })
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
  await page.click('nav button:nth-child(4)')
  await page.selectOption('#quality', 'Low')
  await page.keyboard.press('Escape')
  await page.click('nav button:first-child')
  await page.waitForSelector('#hud')
  await page.waitForFunction(() => document.querySelector('.quest b')?.textContent)
  await page.keyboard.press('p')
  await page.waitForSelector('dialog[open]')
  assert.match(await page.locator('dialog').innerText(), /Resume/)
  assert.deepEqual(errors, [])
  console.log(
    'Offline ZIP matches built file and runs from archive bytes in an offline browser with no external requests. Game starts and pauses.',
  )
} finally {
  server.close()
  await browser.close()
}
