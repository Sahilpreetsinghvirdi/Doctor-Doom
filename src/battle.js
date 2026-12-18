import * as T from 'three'
import { height, sites, dist, clamp, TAU, relics, seedRandom } from './terrain'
import { sound } from './audio'
const V = T.Vector3,
  { sin, cos, PI } = Math
const mint = 0x5affac,
  fire = 0xff5727,
  blue = 0x93dfff
const at = (x, z, h = 0) => new V(x, height(x, z) + h, z)
const cooldowns = [0.34, 2.8, 10, 7, 12]
const keys = ['KeyJ', 'KeyQ', 'KeyE', 'KeyR', 'KeyF']
export function buildBattle(state) {
  const { scene, p, hero, world, camera } = state
  const enemies = [],
    shots = [],
    effects = [],
    seals = [],
    items = [],
    cd = [0, 0, 0, 0, 0]
  let broken = [],
    found = [],
    ward = 0,
    regen = 0,
    flash = 0,
    thunder = 6,
    nextBoss = false,
    taunted = false,
    info = () => {}
  const basic = (color) => new T.MeshBasicMaterial({ color })
  const warningMat = new T.MeshBasicMaterial({
    color: fire,
    transparent: true,
    opacity: 0.34,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const iron = new T.MeshStandardMaterial({ color: 0x35404a, metalness: 0.64, roughness: 0.38 })
  const brass = new T.MeshStandardMaterial({ color: 0xb18c5f, metalness: 0.51, roughness: 0.39 })
  const green = basic(mint),
    orange = basic(fire),
    ice = basic(blue),
    white = basic(0xfff5c4)
  const orb = new T.IcosahedronGeometry(1, 2),
    gem = new T.OctahedronGeometry(1),
    band = new T.TorusGeometry(1, 0.026, 6, 48)
  const beam = new T.CylinderGeometry(1, 1, 1, 7),
    tip = new T.ConeGeometry(1, 1, 6)
  const rand = seedRandom(13103)
  function group(parent, pos) {
    const g = new T.Group()
    parent.add(g)
    if (pos) g.position.copy(pos)
    return g
  }
  function put(parent, geo, mat, x = 0, y = 0, z = 0, w = 1, h = w, d = w) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    parent.add(m)
    return m
  }
  const sprites = new Map()
  function halo(parent, color, r, y = 0) {
    if (!sprites.has(color))
      sprites.set(
        color,
        new T.SpriteMaterial({
          color,
          map: world.glow,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
    const s = new T.Sprite(sprites.get(color))
    s.scale.set(r, r, 1)
    s.position.y = y
    parent.add(s)
    return s
  }
  function line(g, a, b, r, mat) {
    const d = b.clone().sub(a),
      m = put(g, beam, mat, 0, 0, 0, r, d.length(), r)
    m.position.lerpVectors(a, b, 0.5)
    m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize())
    return m
  }
  function effect(node, duration, fn, done) {
    effects.push({ node, age: 0, duration, fn, done })
  }
  function arc(a, b, color = mint, size = 0.05) {
    const g = group(scene),
      steps = clamp(Math.ceil(a.distanceTo(b) / 1.7), 4, 36),
      mat = color === mint ? green : color === blue ? ice : orange
    let prev = a.clone()
    for (let i = 1; i <= steps; i++) {
      const end = a.clone().lerp(b, i / steps)
      if (i < steps) end.add(new V().randomDirection().multiplyScalar(Math.min(1.85, steps * 0.035)))
      line(g, prev, end, size, mat)
      if (i % 4 === 1)
        line(
          g,
          prev,
          prev.clone().add(new V().randomDirection().multiplyScalar(size * 26)),
          size * 0.4,
          mat,
        )
      prev = end
    }
    effect(g, 0.19, (u) => (g.visible = u < 0.52 || u > 0.76))
  }
  function burst(pos, color, r) {
    const g = group(scene, pos),
      flare = halo(g, color, r * 2.5)
    const m = put(g, band, color === mint ? green : color === blue ? ice : orange)
    m.rotation.x = PI / 2
    const bits = []
    for (let j = 0; j < 18; j++) {
      const b = put(g, gem, j % 2 ? white : m.material, 0, 0, 0, 0.075, 0.24, 0.075)
      b.rotation.z = rand() * PI
      bits.push([b, new V().randomDirection().multiplyScalar(r * (0.38 + rand()))])
    }
    effect(g, 0.54, (u) => {
      flare.scale.setScalar(r * 3 * (1 - u) ** 2)
      m.scale.setScalar(r * Math.sqrt(u))
      m.visible = u < 0.63
      for (const [b, vel] of bits) {
        b.position.copy(vel).multiplyScalar(u)
        b.position.y -= u * u * 2
        b.scale.setScalar(0.14 * (1 - u))
      }
    })
  }
  function sentinel(x, z, site, boss = false) {
    const node = group(scene, at(x, z, 2)),
      shell = group(node),
      level = site < 0 ? 0 : site + 1
    const color = boss ? blue : fire,
      hot = boss ? ice : orange
    put(node, orb, iron, 0, 0, 0, 0.75, 0.86, 0.75)
    put(node, gem, hot, 0, 0, 0.62, 0.39, 0.53, 0.3)
    put(node, gem, white, 0, 0, 0.87, 0.13, 0.28, 0.12)
    halo(node, color, 3.7).position.z = 0.97
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4
      const plate = put(
        shell,
        gem,
        j % 2 ? iron : brass,
        sin(a) * 1.09,
        cos(a) * 1.09,
        0,
        0.25,
        j % 2 ? 0.55 : 0.8,
        0.37,
      )
      plate.rotation.z = -a
    }
    put(shell, band, hot, 0, 0, 0, 0.96)
    if (boss) {
      node.scale.setScalar(2.45)
      for (let s of [-1, 1])
        for (let j = 0; j < 6; j++) {
          let shard = put(
            node,
            gem,
            iron,
            s * (1.3 + 0.34 * j),
            1.42 - j * 0.55,
            -0.68,
            0.31,
            1.9 - 0.12 * j,
            0.43,
          )
          shard.rotation.z = -s * 0.96
          put(
            node,
            gem,
            ice,
            s * (1.3 + 0.34 * j),
            1.42 - j * 0.55,
            -0.26,
            0.07,
            0.58,
            0.07,
          ).rotation.z = -s * 0.96
        }
    }
    let hp = boss ? 1150 : 70 + level * 18
    enemies.push({
      node,
      shell,
      site,
      boss,
      hp,
      max: hp,
      home: node.position.clone(),
      pos: node.position,
      seed: rand() * 9,
      shot: 1 + rand() * 1.2,
      hit: 0,
    })
  }
  for (const [i, s] of sites.entries()) {
    const g = group(scene, at(s.x, s.z)),
      material = basic(s.color)
    for (let j = 0; j < 7; j++) {
      const a = (TAU * j) / 7
      put(g, gem, iron, sin(a) * 4, 1.8, cos(a) * 4, 0.7, 2.8, 0.7).rotation.z = 0.13
      put(g, gem, material, sin(a) * 4, 4.5, cos(a) * 4, 0.22, 0.6, 0.22)
    }
    const crystal = put(g, gem, material, 0, 3, 0, 1.25, 2.8, 1.25)
    const ring = put(g, band, material, 0, 3, 0, 2.2)
    halo(g, s.color, 10, 3)
    const col = put(
      g,
      beam,
      new T.MeshBasicMaterial({ color: s.color, opacity: 0.32, transparent: true, depthWrite: false }),
      0,
      35,
      0,
      0.16,
      70,
      0.16,
    )
    seals.push({ g, crystal, ring, col, i })
  }
  for (const [x, z] of relics) {
    let n = group(scene, at(x, z, 1.4))
    put(n, gem, green, 0, 0, 0, 0.36, 0.88, 0.36)
    put(n, band, brass, 0, 0, 0, 0.79)
    halo(n, mint, 4)
    items.push(n)
  }
  const shield = group(hero.root, new V(0, 1, 0))
  put(
    shield,
    new T.IcosahedronGeometry(1.55, 1),
    new T.MeshBasicMaterial({ color: mint, wireframe: true, transparent: true, opacity: 0.32 }),
  )
  put(
    shield,
    orb,
    new T.MeshBasicMaterial({ color: mint, transparent: true, opacity: 0.1, depthWrite: false }),
    0,
    0,
    0,
    1.55,
  )
  const runes = group(scene)
  for (let i = 0; i < 3; i++) put(runes, band, green, 0, 0, 0, 0.19 + i * 0.065)
  for (let i = 0; i < 10; i++)
    put(
      runes,
      gem,
      green,
      cos(i * 0.628) * 0.26,
      sin(i * 0.628) * 0.26,
      0,
      0.018,
      0.045,
      0.012,
    ).rotation.z = i * 0.628
  halo(runes, mint, 1.2)
  const stars = new T.BufferGeometry(),
    embers = new Float32Array(1800)
  for (let i = 0; i < embers.length; i++) embers[i] = rand() * 40 - 20
  stars.setAttribute('position', new T.BufferAttribute(embers, 3))
  const ash = new T.Points(
    stars,
    new T.PointsMaterial({
      color: 0xff902e,
      map: world.glow,
      size: 0.22,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(ash)
  ash.frustumCulled = false
  function clear() {
    for (const a of shots) scene.remove(a.node)
    for (const a of effects) scene.remove(a.node)
    effects.length = shots.length = 0
    ward = regen = 0
    cd.fill(0)
  }
  function reset(save) {
    clear()
    taunted = false
    for (const e of enemies) scene.remove(e.node)
    enemies.length = 0
    broken = save?.broken || []
    found = save?.found || []
    for (let i = 0; i < 3; i++)
      if (!broken.includes(i)) {
        const s = sites[i]
        for (let j = 0; j < 3 + i; j++) {
          const a = (j * TAU) / (3 + i)
          sentinel(s.x + sin(a) * 9, s.z + cos(a) * 9, i)
        }
      }
    for (const [x, z] of [
      [-9, 99],
      [38, 115],
      [-88, -68],
      [94, -15],
      [-82, 72],
      [34, 213],
      [-62, -161],
      [65, -187],
      [233, 42],
    ])
      sentinel(x, z, -1)
    nextBoss = broken.length === 3 && !state.won
    state.victory = false
    if (nextBoss) sentinel(sites[3].x, sites[3].z, 3, true)
  }
  function data() {
    return { broken, found }
  }
  function damage(n, lava = false) {
    if (ward > 0 || state.dead) return
    state.hp = Math.max(0, state.hp - n)
    state.hit = 0.6
    regen = 5
    if (!lava) {
      state.shake = 0.26
      sound('hit')
    }
  }
  function hit(e, dam) {
    if (!e || e.hp <= 0) return
    e.hp -= dam * (1 + found.length * 0.09)
    e.hit = 0.12
    if (e.hp <= 0) {
      burst(e.pos, e.boss ? blue : fire, e.boss ? 15 : 3.2)
      scene.remove(e.node)
      state.hp = Math.min(100, state.hp + 7)
      sound(e.boss ? 'nova' : 'hit')
      if (e.boss) state.victory = true
    }
  }
  function target() {
    const ray = camera.getWorldDirection(new V())
    let high = -Infinity,
      result
    for (const e of enemies) {
      let d = e.pos.distanceTo(p)
      if (e.hp <= 0 || d > 55) continue
      let dot = e.pos.clone().sub(camera.position).normalize().dot(ray)
      let score = dot - d * 0.002
      if (score > high && (dot > 0.81 || d < 12)) {
        result = e
        high = score
      }
    }
    return result
  }
  const forward = () => new V(sin(state.yaw), 0, -cos(state.yaw))
  function press(key) {
    const n = keys.indexOf(key)
    if (n < 0 || cd[n] > 0 || state.dead) return
    cd[n] = cooldowns[n]
    state.cast = 1
    state.spell = n
    const hand = hero.hand.getWorldPosition(new V()),
      aim = target(),
      dir = forward()
    if (n === 0) {
      let goal = aim
        ? aim.pos.clone()
        : camera.getWorldDirection(new V()).multiplyScalar(44).add(camera.position)
      arc(hand, goal)
      burst(goal, mint, 1.4)
      sound('bolt')
      hit(aim, 26)
      if (aim)
        for (const e of enemies)
          if (e !== aim && e.hp > 0 && e.pos.distanceTo(goal) < 14) {
            arc(goal, e.pos)
            hit(e, 12)
          }
    }
    if (n === 1) {
      const old = p.clone(),
        input = new V(
          +state.keys.has('KeyD') - state.keys.has('KeyA'),
          0,
          +state.keys.has('KeyS') - state.keys.has('KeyW'),
        )
      if (input.lengthSq()) dir.copy(input.normalize().applyAxisAngle(new V(0, 1, 0), -state.yaw))
      p.addScaledVector(dir, 15)
      p.y = height(p.x, p.z) + state.alt
      burst(old, mint, 3)
      burst(p, mint, 3)
      arc(old, p, mint, 0.16)
      for (const e of enemies) if (dist(e.pos, old) < 9 || dist(e.pos, p) < 9) hit(e, 50)
      sound('blink')
    }
    if (n === 2) {
      ward = 4
      sound('ward')
    }
    if (n === 3) {
      let end = aim ? aim.pos.clone() : p.clone().addScaledVector(dir, 22)
      end.y = height(end.x, end.z) + 0.5
      const g = group(scene),
        start = end.clone().add(new V(10, 55, 10))
      put(g, orb, orange, 0, 0, 0, 2)
      halo(g, fire, 18)
      const warning = put(scene, band, warningMat, end.x, end.y, end.z, 13)
      warning.rotation.x = PI / 2
      warning.scale.z = 0.2
      effect(
        g,
        0.74,
        (u) => g.position.lerpVectors(start, end, u * u),
        () => {
          burst(end, fire, 16)
          state.shake = 0.61
          sound('nova')
          for (const e of enemies) if (dist(e.pos, end) < 16) hit(e, 132)
        },
      )
      effect(warning, 0.74, () => {})
    }
    if (n === 4) {
      if (!taunted) {
        info('“Hell answers to me.”', 2.5)
        taunted = true
      }
      burst(p.clone().add(new V(0, 1, 0)), mint, 20)
      sound('powers')
      state.shake = 0.4
      for (const e of enemies)
        if (e.hp > 0 && dist(e.pos, p) < 21) {
          arc(e.pos, hand)
          hit(e, 75)
          state.hp = Math.min(100, state.hp + 16)
        }
    }
  }
  function shoot(e, a) {
    const node = group(scene, e.pos)
    put(node, orb, e.boss ? ice : orange, 0, 0, 0, 0.27)
    halo(node, e.boss ? blue : fire, 2.6)
    const vel = p
      .clone()
      .add(new V(0, 1, 0))
      .sub(e.pos)
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), a)
    shots.push({ node, vel: vel.multiplyScalar(e.boss ? 18 : 12), from: e, ttl: 5 })
  }
  function tick(dt, firing, message) {
    info = message
    const t = state.time
    ward = Math.max(0, ward - dt)
    regen -= dt
    state.hit = Math.max(0, state.hit - dt)
    if (regen < 0 && state.hp > 0) state.hp = Math.min(100, state.hp + dt * 2.6)
    shield.visible = ward > 0
    shield.rotation.y = t * 1.5
    runes.visible = state.cast > 0 || state.fly
    hero.hand.getWorldPosition(runes.position)
    runes.quaternion.copy(camera.quaternion)
    runes.rotateZ(t * 4)
    runes.scale.setScalar(0.49 + 0.6 * state.cast)
    for (let i = 0; i < cd.length; i++) cd[i] = Math.max(0, cd[i] - dt)
    if (firing) press('KeyJ')
    for (const e of enemies) {
      if (e.hp <= 0) continue
      const d = dist(e.pos, p)
      e.node.visible = d < 160
      if (!e.node.visible) continue
      e.shell.rotation.z = t * 0.56 + e.seed
      e.hit = Math.max(0, e.hit - dt)
      e.node.scale.setScalar((e.boss ? 2.45 : 1) * (1 + e.hit))
      e.node.lookAt(p.x, p.y + 1, p.z)
      const chase = d < (e.boss ? 59 : 36) && dist(e.home, p) < 49
      const base = chase ? p : e.home,
        ang = t * (chase ? 0.24 : 0.45) + e.seed,
        r = chase ? (e.boss ? 18 : 9) : 2.8
      const x = base.x + sin(ang) * r,
        z = base.z + cos(ang) * r
      const alt = chase ? Math.max(p.y + 1.5, height(e.pos.x, e.pos.z) + 2) : height(x, z) + 2.7
      const v = new V(x, alt + sin(t * 2 + e.seed) * 0.62 + (e.boss ? 3.7 : 0), z).sub(e.pos)
      e.pos.add(v.clampLength(0, dt * (chase ? 5.6 : 2.2)))
      if (chase && (e.shot -= dt) < 0 && e.pos.distanceTo(p) < 42) {
        e.shot = e.boss ? (e.hp < 600 ? 0.96 : 1.58) : 2.6 + rand()
        shoot(e, 0)
        if (e.boss) {
          shoot(e, 0.16)
          shoot(e, -0.16)
          if (e.hp < 600) {
            arc(e.pos, p, blue)
            damage(4)
          }
        }
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i],
        q = s.node.position
      q.addScaledVector(s.vel, dt)
      s.ttl -= dt
      if (q.distanceTo(p.clone().add(new V(0, 1, 0))) < (ward > 0 ? 2.1 : 1.1)) {
        if (ward) {
          arc(q, s.from.pos)
          hit(s.from, 48)
        } else damage(s.from.boss ? 15 : 9)
        s.ttl = 0
      }
      if (s.ttl <= 0 || q.y < height(q.x, q.z) - 0.3) {
        scene.remove(s.node)
        shots.splice(i, 1)
      }
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i],
        u = (e.age += dt) / e.duration
      if (u >= 1) {
        effects.splice(i, 1)
        scene.remove(e.node)
        e.done?.()
      } else e.fn(u)
    }
    seals.forEach(({ g, crystal, ring, i }) => {
      g.visible = i === 3 ? nextBoss && !state.won : !broken.includes(i)
      if (!g.visible) return
      crystal.rotation.y = t
      crystal.position.y = 3 + sin(t) * 0.46
      ring.rotation.set(t * 0.8, t, 0)
      if (i < 3 && !enemies.some((e) => e.site === i && e.hp > 0) && dist(p, sites[i]) < 10) {
        broken.push(i)
        sound('seal')
        burst(g.position, mint, 12)
        info(sites[i].name + '   ·   Seal broken', 3.2)
        if (broken.length === 3) {
          nextBoss = true
          sentinel(sites[3].x, sites[3].z, 3, true)
          info('The Tempest Regent awaits at the Black Throne', 5)
        }
      }
    })
    items.forEach((n, i) => {
      n.visible = !found.includes(i)
      if (!n.visible) return
      n.rotation.y = t * 1.4
      if (dist(n.position, p) < 3.5 && Math.abs(n.position.y - p.y) < 6) {
        found.push(i)
        state.hp = 100
        sound('seal')
        info('Relic reclaimed   ·   +9% power   ·   Health restored', 3.4)
      }
    })
    ash.position.copy(p)
    for (let i = 0; i < embers.length; i += 3) {
      embers[i] += dt * 1.7
      embers[i + 1] += dt * (0.6 + (i % 5) * 0.3)
      if (embers[i] > 20) embers[i] = -20
      if (embers[i + 1] > 20) embers[i + 1] = -20
    }
    stars.attributes.position.needsUpdate = true
    if ((thunder -= dt) < 0) {
      thunder = 6 + rand() * 7
      flash = 1
      const x = p.x + rand() * 240 - 120,
        z = p.z - 80 - rand() * 120
      arc(at(x + 20, z, 110), at(x, z), blue, 0.25)
      sound('thunder')
    }
    flash = Math.max(0, flash - dt * 2.6)
    world.hemi.intensity = 1.09 + flash * flash * 2.4
  }
  function objective() {
    if (state.won) return null
    return sites
      .filter((s, i) => (i === 3 ? nextBoss : !broken.includes(i)))
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
  }
  return {
    reset,
    data,
    clear,
    tick,
    damage,
    press,
    cd,
    cooldowns,
    enemies,
    objective,
    get ward() {
      return ward
    },
  }
}
