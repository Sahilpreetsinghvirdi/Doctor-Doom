import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
const root = process.argv[2]
const executablePath = path.join(root, 'Doctor Doom.exe')
assert.ok(existsSync(executablePath))
for (const file of [
  'resources/Content/art/armor.png',
  'resources/Content/art/ruins.glb',
  'resources/Content/Third-Party-Notices.txt',
  'resources/app.asar',
])
  assert.ok(existsSync(path.join(root, file)), file)
const app = await electron.launch({
  executablePath,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  timeout: 90000,
})
try {
  const page = await app.firstWindow({ timeout: 60000 })
  const errors = []
  page.setDefaultTimeout(100000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 400))
  })
  page.on('requestfailed', (r) => console.error(r.url().slice(0, 100)))
  await page.waitForSelector('nav [data-go=story]')
  assert.equal(page.url(), 'reign://game/index.html')
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
  const fullscreen = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen())
  const before = await fullscreen()
  await page.click('[data-go=fullscreen]')
  await page.waitForTimeout(1200)
  assert.notEqual(await fullscreen(), before)
  await page.click('[data-go=settings]')
  await page.selectOption('#quality', 'Low')
  await page.keyboard.press('Escape')
  await page.click('nav [data-go=story]')
  await page.click('.leaf .action')
  await page.waitForFunction(() => document.querySelector('.quest b')?.textContent.includes('Werner'))
  await page.keyboard.press('p')
  await page.waitForSelector('dialog [data-go=home]')
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('doom-testament-v1')).chapter),
    0,
  )
  assert.deepEqual(errors, [])
  console.log('Installed desktop build loaded WebGL, changed screen mode and started the campaign.')
} finally {
  await app.close()
}
