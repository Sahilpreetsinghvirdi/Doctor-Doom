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
  await page.locator('nav button').nth(1).click()
  await check(page, 'dialog', /Doomfall/)
  await page.keyboard.press('Escape')
  await page.locator('nav button').nth(2).click()
  await check(page, 'dialog', /Shift/)
  await page.keyboard.press('Escape')
  await page.locator('nav button').nth(3).click()
  await page.selectOption('#quality', 'Medium')
  await page.selectOption('#quality', 'Low')
  await page.setInputFiles('#glb', {
    name: 'bad.glb',
    mimeType: 'model/gltf-binary',
    buffer: Buffer.from('not a glb'),
  })
  await page.waitForFunction(() =>
    document.querySelector('#modelStatus')?.textContent.includes('binary glTF'),
  )
  await page.setInputFiles('#glb', 'downloads/Doctor-Doom.glb')
  await page.waitForFunction(() =>
    document.querySelector('#modelStatus')?.textContent.includes('4 animation clips'),
  )
  await page.keyboard.press('Escape')
  await page.locator('nav button').first().click()
  await page.waitForFunction(() => window.debug)
  // Draw one WebGL frame, then simulate the route in fixed time without waiting on GPU readbacks.
  await page.evaluate(() => {
    debug.frame(0.016)
    window.simulate = (n) => {
      for (let i = 0; i < n; i++) debug.frame(0.05, false)
    }
  })
  assert.ok(await page.evaluate(() => debug.renderer.info.render.triangles > 30000))
  assert.ok(await page.evaluate(() => debug.hero.custom && debug.hero.hand.name === 'Right_hand'))
  await page.keyboard.press('p')
  await page.click('dialog [data-go="settings"]')
  await page.click('#restoreModel')
  assert.equal(await page.evaluate(() => debug.hero.custom), false)
  await page.keyboard.press('Escape')
  await page.click('[data-go="resume"]')
  await page.keyboard.down('t')
  await page.evaluate(() => simulate(1))
  assert.ok(await page.evaluate(() => document.getElementById('hud').classList.contains('tracking')))
  await page.keyboard.up('t')
  await page.keyboard.down('c')
  await page.evaluate(() => simulate(7))
  assert.ok(await page.evaluate(() => debug.camera.fov < 48))
  await page.keyboard.up('c')
  console.log('Local GLB validation, equip, animation bindings, restore and aim OK')
  const mapFrame = () => page.evaluate(() => document.querySelector('#worldmap canvas').toDataURL())
  const beforeTurn = await mapFrame()
  await page.keyboard.down('ArrowRight')
  await page.evaluate(() => simulate(5))
  await page.keyboard.up('ArrowRight')
  assert.notEqual(await mapFrame(), beforeTurn)
  await page.keyboard.down('ArrowLeft')
  await page.evaluate(() => simulate(5))
  await page.keyboard.up('ArrowLeft')
  const startTime = await page.evaluate(() => debug.time)
  await page.keyboard.down('Tab')
  await page.keyboard.press('Digit3')
  await page.evaluate(() => simulate(4))
  assert.ok(await page.evaluate(() => debug.wheel))
  assert.ok((await page.evaluate(() => debug.time)) - startTime < 0.03)
  await page.waitForSelector('.wheel.visible .wheelcenter strong')
  assert.match(await page.locator('.wheelcenter strong').textContent(), /Aegis/i)
  await page.keyboard.press('Escape')
  await page.keyboard.up('Tab')
  assert.ok(await page.evaluate(() => !debug.wheel && !debug.battle.ward))
  await page.keyboard.down('Tab')
  await page.mouse.move(580, 393)
  await page.keyboard.up('Tab')
  assert.ok(await page.evaluate(() => !debug.wheel && debug.battle.ward > 3))
  console.log('Minimap rotation, slow-time wheel, cancel and mouse cast OK')
  await page.keyboard.down('w')
  await page.evaluate(() => simulate(10))
  await page.keyboard.up('w')
  assert.ok(await page.evaluate(() => debug.p.z < 126))
  await page.keyboard.press('Space')
  await page.keyboard.down('z')
  await page.evaluate(() => simulate(5))
  await page.keyboard.up('z')
  assert.ok(await page.evaluate(() => debug.fly && debug.alt > 5))
  await page.keyboard.press('q')
  assert.ok(await page.evaluate(() => debug.p.z < 113))
  await page.keyboard.press('m')
  await check(page, 'dialog', /Fallen Gate/)
  await page.keyboard.press('m')
  await page.keyboard.press('p')
  await check(page, 'dialog', /Save & exit/)
  await page.click('[data-go="home"]')
  await check(page, 'nav button:first-child', /continue/i)
  const pos = await page.evaluate(() => debug.p.toArray())
  await page.click('nav button:first-child')
  assert.equal(await page.evaluate(() => debug.p.z), pos[2])
  console.log('Menus, rendered frame, travel, map and checkpoint OK')
  await page.evaluate(() => {
    debug.battle.damage(110)
    simulate(1)
  })
  await check(page, 'dialog', /Rise again/)
  await page.click('[data-go="retry"]')
  assert.equal(await page.evaluate(() => debug.hp), 100)
  // Tests jump between arenas, then win using normal damage, cooldown and objective logic.
  const story = await page.evaluate(async () => {
    const { sites, relics, height } = await import('/src/terrain.js')
    const d = debug
    for (const [x, z] of relics) {
      d.p.set(x, height(x, z), z)
      simulate(1)
    }
    if (d.battle.data().found.length !== 7) throw Error('Missed a relic')
    for (let i = 0; i < 4; i++) {
      const site = sites[i]
      d.p.set(site.x, height(site.x, site.z + 3), site.z + 3)
      d.keys.add('KeyJ')
      for (let n = 0; n < 650; n++) {
        const foe = d.battle.enemies.find((e) => e.site === i && e.hp > 0)
        if (!foe) break
        d.yaw = Math.atan2(foe.pos.x - d.p.x, d.p.z - foe.pos.z)
        d.press('KeyE')
        d.press('KeyF')
        d.press('KeyR')
        simulate(1)
        if (d.dead) throw Error('Died in arena ' + i)
      }
      d.keys.delete('KeyJ')
      if (i < 3 && !d.battle.data().broken.includes(i)) throw Error('Seal failed ' + i)
      if (i < 3) simulate(180)
    }
    return JSON.parse(localStorage.getItem('cinderfall'))
  })
  assert.equal(story.won, true)
  assert.equal(story.broken.length, 3)
  await check(page, 'dialog', /Free roam/)
  await page.click('[data-go="resume"]')
  await page.evaluate(() => simulate(1))
  await page.keyboard.down('t')
  await page.evaluate(() => simulate(1))
  await check(page, '.quest', /Free roam/i)
  await page.keyboard.up('t')
  await page.reload()
  await page.click('nav button:first-child')
  await page.waitForFunction(() => window.debug)
  assert.ok(await page.evaluate(() => debug.won && debug.battle.data().found.length === 7))
  console.log('Death, respawn, all relics, all three seals, boss, free roam and reload OK')
  // Resume in free roam and cross the map with regular movement controls.
  const route = await page.evaluate(async () => {
    const { sites, dist } = await import('/src/terrain.js')
    let d = debug
    const step = () => d.frame(0.05, false)
    if (!d.fly) d.press('Space')
    d.keys.add('KeyZ')
    for (let i = 0; i < 100; i++) step()
    d.keys.delete('KeyZ')
    d.keys.add('KeyW')
    d.keys.add('ShiftLeft')
    const visited = []
    for (const s of sites) {
      for (let k = 0; k < 220 && dist(d.p, s) > 3; k++) {
        d.yaw = Math.atan2(s.x - d.p.x, d.p.z - s.z)
        step()
      }
      if (dist(d.p, s) > 3) throw Error('Flight blocked at ' + s.name)
      visited.push(s.name)
    }
    return visited
  })
  console.log('Flight route OK', route)
  await page.keyboard.press('p')
  await page.click('dialog [data-go="ridge"]')
  assert.ok(
    await page.evaluate(
      () => debug.p.z === 128 && debug.won && !debug.fly && debug.battle.data().found.length === 7,
    ),
  )
  console.log('Return to ridge preserves progress')
  await page.close()
  const phone = await visit(true)
  await phone.tap('nav button:first-child')
  await phone.waitForFunction(() => window.debug)
  await phone.evaluate(() => {
    debug.press('KeyI')
    debug.frame(0.016, false)
  })
  // Touch-capable PCs must still begin with no touch overlays.
  for (const selector of ['#openWheel', '#pause', '#boost', '.pad'])
    assert.equal(await phone.isVisible(selector), false)
  await phone.keyboard.press('p')
  await phone.tap('dialog [data-go="settings"]')
  await phone.check('#touch')
  await phone.keyboard.press('Escape')
  await phone.tap('[data-go="resume"]')
  await phone.evaluate(() => debug.frame(0.02, false))
  await phone.tap('#openWheel')
  await phone.tap('[data-slot="2"]')
  assert.ok(await phone.evaluate(() => debug.battle.ward > 3))
  await phone.tap('[data-power="5"]')
  assert.ok(await phone.evaluate(() => debug.fly))
  await phone.evaluate(() => debug.frame(0.02, false))
  await phone.tap('#worldmap')
  await check(phone, 'dialog', /Black Throne/)
  console.log('Touch wheel, flight and minimap OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
