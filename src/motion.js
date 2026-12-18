import * as T from 'three'
import { clamp } from './terrain'
import { sound, wind } from './audio'
const { sin, cos } = Math

// Damped input in world space keeps a camera turn from teleporting the velocity.
export function locomotion(state) {
  const { hero, scene, p, world } = state
  const velocity = new T.Vector3(),
    m = {},
    spots = [],
    lights = []
  const damp = (name, to, speed, dt) => (m[name] = T.MathUtils.damp(m[name], to, speed, dt))
  let landing = false,
    stride = 0,
    phase = 0,
    previousYaw = 0
  for (let i = 0; i < 2; i++) {
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: world.glow,
        color: 0x35ffad,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(flare)
    lights.push(flare)
  }
  const particles = new T.BufferGeometry(),
    points = new Float32Array(192 * 3)
  const colors = new Float32Array(192 * 3)
  particles.setAttribute('position', new T.BufferAttribute(points, 3))
  particles.setAttribute('color', new T.BufferAttribute(colors, 3))
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      size: 0.32,
      map: world.glow,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  dust.frustumCulled = false
  scene.add(dust)
  let slot = 0,
    carry = 0
  function puff(start, amount, jet = false) {
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * 6.28,
        r = Math.random() * (jet ? 0.46 : amount > 20 ? 5 : 1.1)
      const v = new T.Vector3(cos(a) * r, Math.random() * (jet ? -4 : 1.18), sin(a) * r)
      if (jet) v.addScaledVector(velocity, -0.14)
      const origin = start.clone()
      if (!jet) origin.y += 0.11
      spots[slot] = {
        origin,
        v,
        jet,
        life: 1,
        duration: (jet ? 0.29 : 0.69) * (0.38 + 0.62 * Math.random()),
      }
      slot = (slot + 1) % 192
    }
  }
  function reset() {
    velocity.set(0, 0, 0)
    landing = false
    stride = phase = 0
    previousYaw = state.yaw
    spots.length = 0
    colors.fill(0)
    Object.assign(m, {
      sprint: 0,
      air: +state.fly,
      bank: 0,
      fall: 0,
      aim: 0,
      travel: 0,
      pose: 0,
      lead: 0,
      zoom: 0,
      skill: 0,
    })
  }
  function launch() {
    if (state.fly) {
      if (!landing) puff(p, 76)
      landing = false
    } else landing = true
  }
  function move(input, boost, dt) {
    const { fly, yaw } = state
    const strength = Math.min(1, input.length())
    const aim = state.aim || state.keys.has('KeyC')
    damp('aim', +aim, 13, dt)
    damp('sprint', boost && !aim && strength > 0.15 ? 1 : 0, 7, dt)
    const speed = fly ? 20 + 24 * m.sprint : 6.4 + 5.6 * m.sprint - 2.45 * m.aim
    input.clampLength(0, 1).multiplyScalar(speed)
    velocity.lerp(input, 1 - Math.exp(-dt * (fly ? 15 : strength > 0 ? 17 : 21)))
    if (velocity.lengthSq() < 0.0001) velocity.setScalar(0)
    p.addScaledVector(velocity, dt)
    m.travel = clamp(velocity.length() / speed)
    m.pitch = state.pitch
    const rotation = yaw - previousYaw
    const delta = Math.atan2(sin(rotation), cos(rotation))
    const turn = (delta / Math.max(0.01, dt)) * 0.32
    const sway = (velocity.x * cos(yaw) + velocity.z * sin(yaw)) / speed
    damp('bank', clamp(turn * m.travel + sway * 0.37, -1, 1), 7, dt)
    damp('air', +(fly || landing), 6.5, dt)
    damp('lead', sway * 0.18, 7, dt)
    wind(m.air * m.travel * (0.43 + 0.57 * m.sprint))
    previousYaw = yaw
  }
  function animate(ground, dt) {
    const { fly, cast, spell, time } = state
    if (landing && p.y - ground < 0.17) {
      landing = false
      m.fall = 1
      puff(p, 84)
      sound('land')
      state.shake = Math.max(0.145, state.shake)
    }
    damp('fall', 0, 8, dt)
    if (cast > 0.2) m.skill = spell
    damp('pose', Math.min(1, cast * 2.45), cast > 0.5 ? 26 : 10, dt)
    hero.update(dt, time, m.travel > 0.08, fly, m.pose, m.sprint > 0.5, m)
    stride += dt * (10 + 4 * m.sprint) * (0.64 + 0.36 * m.travel)
    if (stride >= Math.PI) {
      phase = 1 - phase
      stride %= Math.PI
      if (m.travel > 0.45 && m.air < 0.1 && p.y - ground < 0.2) {
        sound('step')
        puff(hero.feet?.[phase]?.getWorldPosition(new T.Vector3()) || p, 7)
      }
    }
    carry += dt * 150
    for (const [i, f] of lights.entries()) {
      f.visible = m.air > 0.05
      if (!f.visible) continue
      if (hero.feet?.[i]) hero.feet[i].getWorldPosition(f.position)
      else
        f.position
          .set(i ? 0.13 : -0.13, 0.15, 0)
          .applyQuaternion(hero.root.quaternion)
          .add(p)
      f.position.y -= 0.17
      f.scale.setScalar((0.57 + 0.25 * m.sprint + 0.065 * sin(22 * time)) * m.air)
      if (carry >= 1) puff(f.position, Math.floor(carry), true)
    }
    carry %= 1
    spots.forEach((s, i) => {
      if (s.life <= 0) return
      s.origin.addScaledVector(s.v, dt)
      s.v.y -= dt * 1.32
      s.life = Math.max(0, s.life - dt / s.duration)
      s.origin.toArray(points, i * 3)
      const fade = s.life * s.life
      colors[i * 3] = (s.jet ? 0.11 : 0.38) * fade
      colors[i * 3 + 1] = (s.jet ? 1.65 : 0.27) * fade
      colors[i * 3 + 2] = (s.jet ? 0.76 : 0.17) * fade
    })
    particles.attributes.position.needsUpdate = particles.attributes.color.needsUpdate = true
  }
  return { reset, launch, move, animate, m }
}
