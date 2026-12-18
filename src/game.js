import * as T from 'three'
import { makeCinema } from './cinema'
import { createDoom } from './doom'
import { buildWorld } from './world'
import { spawn, height, clamp, dist, fault } from './terrain'
import { sound } from './audio'
import { buildBattle } from './battle'
import { makeHud } from './hud'
const V = T.Vector3,
  { sin, cos, PI } = Math
export async function createGame(target, prefs, onPause, progress) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }),
    canvas = renderer.domElement
  target.replaceChildren(canvas)
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.07, 840)
  function resize() {
    let scale = { High: 1.35, Medium: 1, Low: 0.7 }[prefs.quality]
    renderer.setPixelRatio(Math.min(devicePixelRatio, scale))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.shadowMap.enabled = prefs.quality !== 'Low'
  }
  resize()
  window.addEventListener('resize', resize)
  const [world, hero] = await Promise.all([buildWorld(scene, progress), createDoom()])
  scene.add(hero.root)
  const paint = makeCinema(renderer, scene, camera, prefs)
  const p = hero.root.position,
    keys = new Set(),
    state = { p, hero, scene, world, camera, keys, prefs, frames: 0 }
  const battle = buildBattle(state),
    hud = makeHud(target, state, battle, onPause)
  const handFX = new T.PointLight(0x29ffa2, 2, 2.5)
  scene.add(handFX)
  const eye = new V(),
    forward = new V(),
    right = new V(),
    goal = new V(),
    move = new V()
  const manual = import.meta.env.DEV && location.search.includes('manual')
  let raf = 0,
    playing = false,
    last = 0,
    savetime = 0,
    drag = null,
    intro = 0,
    hold = false,
    tap = false
  const posAt = (x, z, h = 0) => new V(x, world.surface(x, z) + h, z)
  function start(s) {
    Object.assign(state, {
      yaw: s?.yaw ?? 0,
      pitch: 0.086,
      fly: s?.fly ?? false,
      alt: s?.alt ?? 0,
      hp: s?.hp > 0 ? s.hp : 100,
      cast: 0,
      shake: 0,
      hit: 0,
      time: 0,
      frames: 0,
      dead: false,
      won: s?.won || false,
    })
    p.copy(posAt(s?.x ?? spawn.x, s?.z ?? spawn.z, state.alt))
    hero.root.rotation.y = PI - state.yaw
    battle.reset(s)
    hud.reset()
    intro = s ? 0 : 3.65
    hold = false
    hud.message(s ? 'Welcome back, Victor' : 'Break the three seals and claim the Black Throne', 4.5)
    resize()
  }
  function save() {
    if (state.hp <= 0) return
    try {
      localStorage.setItem(
        'cinderfall',
        JSON.stringify({
          x: p.x,
          z: p.z,
          hp: state.hp,
          yaw: state.yaw,
          alt: state.alt,
          fly: state.fly,
          won: state.won,
          ...battle.data(),
        }),
      )
    } catch {
      hud.message('Browser storage unavailable   ·   Progress is temporary')
    }
  }
  function respawn() {
    p.copy(posAt(spawn.x, spawn.z))
    Object.assign(state, { hp: 100, fly: false, alt: 0, dead: false, hit: 0, yaw: 0, pitch: 0.086 })
    battle.clear()
    save()
  }
  function pause() {
    cancelAnimationFrame(raf)
    playing = false
    keys.clear()
    hold = tap = false
    drag = null
    hud.clear()
    save()
  }
  function resume() {
    if (playing) return
    playing = true
    last = performance.now()
    if (!manual) raf = requestAnimationFrame(loop)
  }
  function press(key) {
    if (!playing) return
    intro = 0
    if (key === 'Space') {
      state.fly = !state.fly
      state.alt = state.fly ? Math.max(4.8, state.alt) : 0
      sound('fly')
      hud.message(state.fly ? 'Flight   ·   Z rise    X descend    Shift boost' : 'Landing', 2)
    } else if (key === 'KeyV') {
      state.yaw += PI
      state.pitch = 0.07
    } else if (key === 'KeyH') {
      hud.toggle()
    } else battle.press(key)
  }
  function look(x, y) {
    if (!playing) return
    intro = 0
    state.yaw += x * 0.0027 * prefs.sensitivity
    state.pitch = clamp(state.pitch + y * 0.0023 * prefs.sensitivity, -0.95, 1.2)
  }
  hud.bind(press, look)
  document.addEventListener('keydown', (e) => {
    if (!playing) return
    keys.add(e.code)
    if (!e.repeat) press(e.code)
    if (e.code === 'Space') e.preventDefault()
  })
  document.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    if (playing) onPause()
  })
  window.addEventListener('pagehide', () => {
    if (playing) save()
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing || e.pointerType === 'touch') return
    intro = 0
    drag = e.pointerId
    if (e.button === 0) hold = tap = true
    if (!document.pointerLockElement && canvas.requestPointerLock)
      canvas.requestPointerLock()?.catch(() => {})
  })
  document.addEventListener('pointerup', (e) => {
    if (e.pointerId === drag) {
      hold = false
      drag = null
    }
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas || drag !== null) look(e.movementX, e.movementY)
  })
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && playing) onPause()
  })
  function frame(dt, render = true) {
    state.time += dt
    const t = state.time
    const axis = (a, b) => +keys.has(a) - keys.has(b)
    intro = Math.max(0, intro - dt)
    const spin = clamp((intro - 0.3) / 2.7)
    state.yaw += axis('ArrowRight', 'ArrowLeft') * dt * 2.1 * prefs.sensitivity
    state.pitch = clamp(state.pitch + axis('ArrowDown', 'ArrowUp') * dt * 1.36, -0.95, 1.2)
    let yaw = state.yaw
    forward.set(sin(yaw), 0, -cos(yaw))
    right.set(cos(yaw), 0, sin(yaw))
    move
      .copy(forward)
      .multiplyScalar(axis('KeyW', 'KeyS') + hud.stick.y)
      .addScaledVector(right, axis('KeyD', 'KeyA') + hud.stick.x)
    const moving = move.lengthSq() > 0.01,
      boost = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const speed = state.fly ? (boost ? 44 : 20) : boost ? 12 : 6.4
    if (state.fly) state.alt = clamp(state.alt + axis('KeyZ', 'KeyX') * dt * 16, 2.5, 68)
    if (moving) p.addScaledVector(move.normalize(), dt * speed)
    const radius = Math.hypot(p.x, p.z)
    if (radius > 340) {
      p.x *= 340 / radius
      p.z *= 340 / radius
      hud.message('The storm blocks your path', 1)
    }
    for (const c of world.colliders) {
      if (p.y > c.top + 0.2 || Math.abs(c.z - p.z) > c.r + 1 || Math.abs(c.x - p.x) > c.r + 1) continue
      const d = dist(c, p)
      if (d < c.r + 0.35) {
        const a = Math.atan2(p.z - c.z, p.x - c.x)
        p.x = c.x + (c.r + 0.36) * cos(a)
        p.z = c.z + (c.r + 0.36) * sin(a)
      }
    }
    const h = world.surface(p.x, p.z)
    p.y = Math.max(
      h - 0.04,
      T.MathUtils.damp(p.y, h + state.alt + (state.fly ? 0.14 * sin(t * 2) : 0), state.fly ? 5 : 18, dt),
    )
    if (!state.fly && fault(p.x, p.z) < 0.1 && p.y - h < 1) {
      battle.damage(12 * dt, true)
      hud.message('Molten ground   ·   Space to fly', 1.6)
    }
    if (moving || hold || keys.has('KeyJ') || state.cast > 0.3) {
      const angle = hold || keys.has('KeyJ') || state.cast > 0.3 ? PI - yaw : Math.atan2(move.x, move.z)
      let diff = angle - hero.root.rotation.y
      hero.root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-14 * dt))
    }
    const viewYaw = yaw + PI * spin * spin * (3 - 2 * spin)
    const pitch = state.pitch + (state.fly ? 0.15 : 0) - 0.14 * spin
    const len = (state.fly ? 5.4 : 4.35) - spin * 1.03
    const dir = new V(sin(viewYaw) * cos(pitch), -sin(pitch), -cos(viewYaw) * cos(pitch))
    eye.copy(p)
    eye.y += 1.58 - spin * 0.22
    eye.x += cos(viewYaw) * 0.76 * (1 - spin)
    eye.z += sin(viewYaw) * 0.76 * (1 - spin)
    goal.copy(eye).addScaledVector(dir, -len)
    // Pull in when a tower or hillside would obscure the camera.
    for (const c of world.colliders) {
      if (c.top < goal.y || Math.abs(c.z - goal.z) > c.r + 1 || Math.abs(c.x - goal.x) > c.r + 1)
        continue
      const d = dist(c, goal)
      if (d < c.r + 0.3) goal.lerp(eye, clamp((c.r + 0.45 - d) / len, 0.2, 0.85))
    }
    goal.y = Math.max(goal.y, height(goal.x, goal.z) + 0.45)
    state.shake = Math.max(0, state.shake - dt * 1.6)
    camera.position.copy(goal)
    if (prefs.shake) camera.position.y += (Math.random() - 0.5) * state.shake
    camera.lookAt(eye.clone().addScaledVector(dir, 6))
    camera.updateMatrixWorld()
    state.cast = Math.max(0, state.cast - dt * 2.75)
    hero.update(dt, t, moving, state.fly, Math.min(1, state.cast * 2), boost)
    hero.hand.getWorldPosition(handFX.position)
    handFX.intensity = 0.52 + state.cast * 5
    world.tick(p, t)
    battle.tick(dt, hold || tap || keys.has('KeyJ'), hud.message)
    tap = false
    if (state.hp <= 0 && !state.dead) {
      state.dead = true
      onPause('dead')
    }
    if (state.victory) {
      state.victory = false
      state.won = true
      onPause('win')
    }
    hud.draw(spin)
    if ((savetime += dt) > 5) {
      save()
      savetime = 0
    }
    if (render) paint(state)
    state.frames++
  }
  function loop(now) {
    if (!playing) return
    const dt = clamp((now - last) * 0.001, 0, 0.07)
    last = now
    frame(dt)
    if (playing) raf = requestAnimationFrame(loop)
  }
  if (import.meta.env.DEV && location.search.includes('debug'))
    window.debug = Object.assign(state, { battle, renderer, frame, press, save, respawn })
  progress(100)
  return { start, pause, resume, respawn, resize, save, map: hud.map }
}
