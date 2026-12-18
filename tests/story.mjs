import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/?debug&manual'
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
async function visit(touch) {
  const page = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 900, height: 620 },
    hasTouch: touch,
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto(url)
  await page.waitForSelector('nav button')
  await page.evaluate(() =>
    localStorage.setItem('ash-options', JSON.stringify({ quality: 'Low', sound: 0 })),
  )
  await page.reload()
  return page
}
const check = async (page, select, what) => assert.match(await page.locator(select).innerText(), what)
try {
  const page = await visit(false)
  const save = JSON.stringify({ x: 3, z: 126, hp: 73, broken: [0], found: [2] })
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem('doom-testament-v1')))
  await page.evaluate((data) => localStorage.setItem('cinderfall', data), save)
  await page.click('nav [data-go=story]')
  assert.equal(await page.locator('.spine button:disabled').count(), 19)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.debug)
  await page.keyboard.down('w')
  await page.evaluate(() => {
    for (let i = 0; i < 43; i++) debug.frame(0.05, false)
  })
  await page.keyboard.up('w')
  await page.evaluate(() => debug.frame(0.06, false))
  await check(page, '.story-cue', /Hold G/)
  await page.keyboard.down('g')
  await page.evaluate(() => {
    for (let i = 0; i < 22; i++) debug.frame(0.05, false)
  })
  await page.keyboard.up('g')
  assert.deepEqual(await progress(), { chapter: 0, step: 1 })
  await page.keyboard.press('m')
  await check(page, 'dialog', /campfire/)
  assert.doesNotMatch(await page.locator('dialog').innerText(), /Black Throne/)
  await page.keyboard.press('m')
  await page.reload()
  await page.click('nav [data-go=story]')
  await check(page, '.leaf .action', /Resume chapter/)
  await page.click('.leaf .action')
  await page.waitForFunction(() => window.debug)
  await page.evaluate(() => {
    debug.battle.damage(110)
    debug.frame(0.05, false)
  })
  await check(page, 'dialog', /current story objective/)
  await page.click('[data-go=retry]')
  assert.deepEqual(await page.evaluate(() => [debug.hp, debug.story.step]), [100, 1])
  await page.evaluate(() => {
    const d = debug,
      s = d.story
    d.p.copy(s.goal)
    for (let i = 0; i < 1000; i++) {
      d.frame(0.05, false)
      if (document.querySelector('.toast').textContent.includes('light fell')) return
    }
    throw Error('Failed defense did not reset')
  })
  console.log('Walk, first interaction, map, checkpoint reload, death, defense failure OK')
  let completed = 1
  for (let chapter = 0; chapter < 20; chapter++) {
    const report = await page.evaluate((ch) => {
      const d = debug,
        s = d.story
      if (s.chapter !== ch || s.replay) throw Error('Wrong chapter')
      let cleared = 0
      const sim = () => d.frame(0.05, false)
      while (!s.complete) {
        const start = s.step,
          t = s.task,
          g = s.goal
        const fail = (why) => {
          throw Error(
            t.name +
              ' / ' +
              why +
              ' / ' +
              s.status +
              ' / ' +
              s.prompt +
              ' / ' +
              d.p.toArray().join(',') +
              ' / ' +
              s.goal.toArray().join(','),
          )
        }
        // Move across stretches of the overworld instantly to test the trials themselves.
        // Flight courses use the movement simulation from the previous objective onward.
        if (t.kind !== 'flight') {
          if (d.fly) d.press('Space')
          d.p.copy(g)
          sim()
        }
        if (t.kind === 'flight') {
          if (!d.fly) d.press('Space')
          if (ch === 1) {
            d.p.copy(g)
            sim()
            if (s.gate !== 1) fail('missed first ring')
            for (let i = 0; i < 560; i++) sim()
            if (s.gate !== 0) fail('timeout')
            d.p.z += 12
            sim()
          }
        }
        for (let i = 0; i < 1300 && !s.complete && start === s.step; i++) {
          if (d.dead) fail('died')
          d.keys.clear()
          if (t.kind === 'take') d.keys.add('KeyG')
          if (t.kind === 'tune' && s.aligned) d.press('KeyG')
          if (t.kind === 'cast') d.press(['KeyJ', '', 'KeyE', '', 'KeyF'][t.spell])
          if (t.kind === 'flight') {
            const b = s.goal
            const radius = Math.hypot(b.x - d.p.x, b.z - d.p.z)
            d.yaw = Math.atan2(b.x - d.p.x, d.p.z - b.z)
            const wanted = b.y - d.world.surface(b.x, b.z)
            if (Math.abs(d.alt - wanted) > 0.45) d.keys.add(d.alt < wanted ? 'KeyZ' : 'KeyX')
            if (radius > 2) d.keys.add('KeyW')
            if (radius > 15 && i % 140 > 100) d.keys.add('KeyZ')
          }
          if (['fight', 'defend'].includes(t.kind)) {
            const foe = d.battle.enemies.find((e) => e.hp > 0)
            if (foe) d.yaw = Math.atan2(foe.pos.x - d.p.x, d.p.z - foe.pos.z)
            d.press('KeyE')
            d.press('KeyF')
            d.press('KeyR')
            d.keys.add('KeyJ')
          }
          sim()
        }
        d.keys.clear()
        if (!s.complete && start === s.step) fail('stuck')
        cleared++
      }
      if (ch === 19 && d.hp !== 1) throw Error('Final life transfer failed')
      return { title: s.book.title, cleared }
    }, chapter)
    console.log(chapter + 1, report.title, report.cleared)
    completed += report.cleared
    await check(page, 'dialog', chapter === 19 ? /All twenty memories unlocked/i : /Next chapter/)
    assert.deepEqual(await progress(), { chapter: chapter + 1, step: 0 })
    await page.click('dialog [data-go=story]')
    if (chapter < 19) await page.click('.leaf .action')
  }
  assert.equal(completed, 81)
  assert.equal(await page.locator('.spine button:disabled').count(), 0)
  await page.click('.spine [data-index="0"]')
  await check(page, '.leaf .action', /Replay chapter/)
  await page.click('.leaf .action')
  await page.evaluate(() => {
    const d = debug
    d.p.copy(d.story.goal)
    d.keys.add('KeyG')
    for (let i = 0; i < 26; i++) d.frame(0.05, false)
    d.keys.clear()
  })
  assert.deepEqual(await progress(), { chapter: 20, step: 0 })
  await page.keyboard.press('p')
  await page.click('[data-go=home]')
  assert.equal(await page.evaluate(() => localStorage.getItem('cinderfall')), save)
  await page.click('[data-go=play]')
  assert.deepEqual(
    await page.evaluate(() => {
      debug.frame(0.02, false)
      return [debug.story, debug.p.z, debug.battle.data().found]
    }),
    [null, 126, [2]],
  )
  console.log('All 81 objectives, replay and open-world isolation OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
