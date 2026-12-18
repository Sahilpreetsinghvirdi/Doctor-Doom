import { buildCampaign } from './campaign'
import * as T from 'three'
import { makeCinema } from './cinema'
import { createAvatar } from './avatar'
import { buildWorld } from './world'
import { spawn, clamp, dist, fault } from './terrain'
import { locomotion } from './motion'
import { wind, sound } from './audio'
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
    const pixels = { High: 2450000, Medium: 1700000, Low: 920000 }[prefs.quality]
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, scale, Math.sqrt(pixels / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.shadowMap.enabled = prefs.quality !== 'Low'
  }
  resize()
  window.addEventListener('resize', resize)
  const [world, hero] = await Promise.all([buildWorld(scene, progress), createAvatar()])
  scene.add(hero.root)
  const paint = makeCinema(renderer, scene, camera, prefs)
  const p = hero.root.position,
    keys = new Set(),
    state = { p, hero, scene, world, camera, keys, prefs, frames: 0 }
  const motion = locomotion(state),
    m = motion.m
  const battle = buildBattle(state),
    hud = makeHud(target, state, battle, onPause),
    campaign = buildCampaign(state, battle, hud, onPause)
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
  function start(s, story) {
    Object.assign(state, {
      yaw: s?.yaw ?? 0,
      incline: 0,
      pitch: 0.086,
      fly: s?.fly ?? false,
      alt: s?.alt ?? 0,
      hp: s?.hp > 0 ? s.hp : 100,
      used: -1,
      usedAt: -10,
      spell: 0,
      aim: false,
      cast: 0,
      shake: 0,
      hit: 0,
      time: 0,
      frames: 0,
      dead: false,
      won: s?.won || false,
    })
    p.copy(posAt(s?.x ?? spawn.x, s?.z ?? spawn.z, state.alt))
    hud.reset()
    campaign.start(story)
    hero.root.rotation.y = PI - state.yaw
    motion.reset()
    if (!story) battle.reset(s)
    intro = s || story ? 0 : 3.65
    hold = false

    resize()
  }
  function save() {
    if (state.hp <= 0 || state.story) return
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
  function ridge() {
    start({ ...battle.data(), hp: state.hp, won: state.won })
    hud.message('Back on the ridge', 2.1)
    save()
  }
  function respawn() {
    if (state.story) return start(null, state.story)
    p.copy(posAt(spawn.x, spawn.z))
    Object.assign(state, { hp: 100, fly: false, alt: 0, dead: false, hit: 0, yaw: 0, pitch: 0.086 })
    state.incline = state.cast = 0
    hero.root.rotation.y = PI
    motion.reset()
    battle.clear()
    save()
  }
  function pause() {
    cancelAnimationFrame(raf)
    playing = false
    state.aim = false
    wind(0)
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
    if (key === 'KeyG') campaign.press()
    else if (key === 'Space') {
      state.fly = !state.fly
      state.used = 5
      state.usedAt = state.time
      state.alt = state.fly ? Math.max(4.8, state.alt) : 0
      motion.launch()
      sound('fly')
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
    const focus = 1 - 0.48 * m.aim
    state.yaw += x * focus * 0.0027 * prefs.sensitivity
    state.pitch = clamp(state.pitch + y * focus * 0.0023 * prefs.sensitivity, -0.95, 1.2)
  }
  hud.bind(press, look)
  document.addEventListener('keydown', (e) => {
    if (!playing) return
    if (e.code === 'Tab') {
      e.preventDefault()
      if (!e.repeat) {
        intro = 0
        hold = tap = false
        state.aim = false
        hud.wheel.open('keys')
      }
      return
    }
    if (state.wheel) {
      e.preventDefault()
      if (!e.repeat) hud.wheel.key(e.code)
      return
    }
    keys.add(e.code)
    if (!e.repeat) press(e.code)
    if (e.code === 'Space') e.preventDefault()
  })
  document.addEventListener(
    'keydown',
    (e) => {
      if (state.wheel && e.code === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        hud.wheel.close()
      }
    },
    true,
  )
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Tab' && state.wheel) {
      e.preventDefault()
      hud.wheel.close(true)
    }
    keys.delete(e.code)
  })
  window.addEventListener('blur', () => {
    if (playing) onPause()
  })
  window.addEventListener('pagehide', () => {
    if (playing) save()
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing || e.pointerType === 'touch') return
    if (state.wheel) {
      e.preventDefault()
      hud.wheel.close(e.button === 0)
      return
    }
    intro = 0
    drag = e.pointerId
    if (e.button === 2) state.aim = true
    if (e.button === 0) hold = tap = true
    if (!document.pointerLockElement && canvas.requestPointerLock)
      canvas.requestPointerLock()?.catch(() => {})
  })
  // Pointerdown only fires on the first pressed button. Support firing while focusing.
  canvas.addEventListener('mousedown', (e) => {
    if (!playing || state.wheel) return
    if (e.button === 0) hold = tap = true
    if (e.button === 2) state.aim = true
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!playing) return
      e.preventDefault()
      state.zoom = clamp((state.zoom || 0) + 0.0025 * e.deltaY, -1.15, 3.45)
    },
    { passive: false },
  )
  document.addEventListener('mouseup', (e) => {
    if (e.button === 2) state.aim = false
    if (e.button === 0) hold = false
  })
  document.addEventListener('pointerup', (e) => {
    if (e.button === 2) state.aim = false
    if (e.pointerId === drag) {
      hold = false
      drag = null
    }
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  document.addEventListener('mousemove', (e) => {
    if (state.wheel) {
      hud.wheel.mouse(e)
      return
    }
    if (document.pointerLockElement === canvas || drag !== null) look(e.movementX, e.movementY)
  })
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && playing) onPause()
  })
  function frame(dt, render = true) {
    if (state.wheel) dt *= 0.085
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

    if (state.fly) state.alt = clamp(state.alt + axis('KeyZ', 'KeyX') * dt * 16, 2.5, 68)
    motion.move(move, boost, dt)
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
      T.MathUtils.damp(
        p.y,
        h + state.alt + (state.fly ? 0.14 * sin(t * 2) : 0),
        state.fly ? 5 : p.y - h > 1.4 ? 5 : 19,
        dt,
      ),
    )
    if (!state.fly && fault(p.x, p.z) < 0.1 && p.y - h < 1) {
      battle.damage(12 * dt, true)
      hud.message('Molten ground   ·   Space to fly', 1.6)
    }
    if (moving || m.aim > 0.12 || hold || keys.has('KeyJ') || state.cast > 0.3) {
      const angle =
        m.aim > 0.12 || hold || keys.has('KeyJ') || state.cast > 0.3
          ? PI - yaw
          : Math.atan2(move.x, move.z)
      let diff = angle - hero.root.rotation.y
      hero.root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-14 * dt))
    }
    const viewYaw = yaw + PI * spin * spin * (3 - 2 * spin)
    const climb = world.surface(p.x + forward.x * 10, p.z + forward.z * 10) - h
    const uphill = clamp(Math.atan2(climb, 10) - 0.05, 0, 0.54)
    state.incline = T.MathUtils.damp(state.incline, uphill, 8, dt)
    const pitch =
      state.pitch +
      m.air * 0.135 * (1 - m.aim) -
      0.141 * spin -
      state.incline * (1 - spin) * (1 - m.air) * (1 - m.aim) * 0.84
    m.zoom = T.MathUtils.damp(m.zoom, state.zoom || 0, 12, dt)
    camera.fov = 59 + 9 * m.sprint + 2.5 * m.air - 14 * m.aim - 3 * spin
    camera.updateProjectionMatrix()
    const len = Math.max(
      1.97,
      4.54 + 1.04 * m.air + 0.44 * m.sprint - spin * 1.43 - 1.77 * m.aim + m.zoom * (1 - m.aim),
    )
    const dir = new V(sin(viewYaw) * cos(pitch), -sin(pitch), -cos(viewYaw) * cos(pitch))
    eye.copy(p)
    eye.y +=
      1.43 -
      0.19 * spin +
      0.14 * m.aim -
      0.077 * m.fall +
      state.incline * (1 - m.air) * (1 - m.aim) * 0.72
    const shoulder = (0.89 - 0.24 * m.aim + m.lead) * Math.min(1, camera.aspect * 0.84)
    eye.x += cos(viewYaw) * shoulder * (1 - spin)
    eye.z += sin(viewYaw) * shoulder * (1 - spin)
    goal.copy(eye).addScaledVector(dir, -len)
    // Sweep the full boom so a thin column cannot get between the lens and the hero.
    const vx = goal.x - eye.x,
      vz = goal.z - eye.z,
      span = Math.max(0.001, vx * vx + vz * vz)
    let reach = 1
    for (const c of world.colliders) {
      const x = c.x - eye.x,
        z = c.z - eye.z,
        r = c.r + 0.22
      if (Math.abs(x) > len + r || Math.abs(z) > len + r) continue
      const u = clamp((x * vx + z * vz) / span)
      const gap = r * r - (x - vx * u) ** 2 - (z - vz * u) ** 2
      if (gap > 0 && c.top > eye.y + u * (goal.y - eye.y) - 0.1)
        reach = Math.min(reach, Math.max(0.26, u - Math.sqrt(gap / span)))
    }
    goal.lerp(eye, 1 - reach)
    goal.y = Math.max(goal.y, world.surface(goal.x, goal.z) + 0.46)
    state.shake = Math.max(0, state.shake - dt * 1.6)
    camera.position.copy(goal)
    if (prefs.shake) camera.position.y += (Math.random() - 0.5) * state.shake
    camera.lookAt(eye.clone().addScaledVector(dir, 6))
    if (prefs.shake) camera.rotateZ(-0.029 * m.bank * m.air)
    camera.updateMatrixWorld()
    state.cast = Math.max(0, state.cast - dt * (state.spell === 0 ? 2.75 : 1.64))
    motion.animate(h, dt)
    hero.hand.getWorldPosition(handFX.position)
    handFX.intensity = 0.075 + m.air * 0.28 + state.cast * 4
    world.tick(p, t)
    battle.tick(dt, !state.wheel && (hold || tap || keys.has('KeyJ')), hud.message)
    campaign.tick(dt)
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
  return {
    get story() {
      return state.story
    },
    start,
    pause,
    resume,
    ridge,
    respawn,
    resize,
    save,
    map: hud.map,
    equip: hero.equip,
  }
}
