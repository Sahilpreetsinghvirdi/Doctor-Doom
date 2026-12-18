import * as T from 'three'
import { sigilTexture } from './sorcery'
import { TAU, seedRandom } from './terrain'

const palettes = {
  normal: [0xffffff, 0x717e89, 0xffd6a6, 0xff902e, 0.00255],
  snow: [0xadcbf0, 0xb2c6d7, 0xd1e8ff, 0xe3f7ff, 0.0044],
  storm: [0x8d9eb6, 0x667382, 0xb4d0ea, 0x7cecff, 0.0033],
  dawn: [0xffe0b2, 0xc6875d, 0xffc084, 0xffd384, 0.0024],
  inferno: [0xed653a, 0x8d2f1c, 0xff7644, 0xff7421, 0.0045],
  cosmos: [0x847dbc, 0x494174, 0xdebfff, 0xccaaff, 0.0022],
  ivory: [0xffefcc, 0xd8ccb6, 0xfff3d9, 0xffe69f, 0.0038],
  eclipse: [0x414170, 0x302642, 0x9984e2, 0xbb80ff, 0.0039],
}

// Reuse geometry across all chapters. Only the current landmark enters the scene.
export function storyStage({ scene, world, p }) {
  const { sin, cos, PI } = Math
  function group(parent) {
    const g = new T.Group()
    parent?.add(g)
    return g
  }
  const root = group(scene),
    plinth = group(root),
    marker = group(root),
    satellite = group(scene)
  const cube = new T.BoxGeometry(),
    hoop = new T.TorusGeometry(1, 0.032, 8, 72),
    pillar = new T.CylinderGeometry(1, 1, 1, 12),
    gem = new T.OctahedronGeometry(),
    plane = new T.PlaneGeometry(2, 2)
  const metal = (color, metalness = 0.62, roughness = 0.36) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      normalMap: world.assets.trimN,
      normalScale: new T.Vector2(0.29, 0.29),
    })
  const gold = metal(0xe9b05f),
    iron = metal(0x444d53),
    leather = metal(0x632e1c, 0.1, 0.8),
    paper = metal(0xffdfa4, 0.04, 0.88),
    stone = new T.MeshStandardMaterial({
      map: world.assets.slab,
      normalMap: world.assets.slabN,
      color: 0x969491,
    }),
    light = new T.MeshBasicMaterial({ color: new T.Color(2, 1.35, 0.45) }),
    rune = new T.MeshBasicMaterial({
      map: sigilTexture(),
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xffca78,
    })
  const glow = new T.SpriteMaterial({
    map: world.glow,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    color: 0xffb43c,
  })
  function put(parent, geo, mat, x, y, z, w, h = w, d = w) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.castShadow = !!mat.isMeshStandardMaterial
    m.receiveShadow = m.castShadow
    parent.add(m)
    return m
  }
  function flare(parent, y, r) {
    const sprite = new T.Sprite(glow)
    sprite.position.y = y
    sprite.scale.set(r, r, 1)
    parent.add(sprite)
    return sprite
  }
  put(plinth, pillar, stone, 0, -0.49, 0, 1.65, 1.23, 1.65)
  put(plinth, pillar, gold, 0, 0.136, 0, 1.4, 0.06, 1.4)
  put(plinth, pillar, iron, 0, 0.2, 0, 1.35, 0.11, 1.35)
  const ground = put(plinth, plane, rune, 0, 0.27, 0, 1.32)
  ground.rotation.x = -PI / 2
  // The gold lozenge is the same symbol used by both navigation maps.
  put(marker, hoop, light, 0, 0, 0, 0.25, 0.34, 0.25)
  put(marker, gem, light, 0, 0, 0, 0.09, 0.22, 0.09)
  flare(marker, 0, 1.7)
  const column = new T.MeshBasicMaterial({
    color: 0xffc066,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  put(marker, pillar, column, 0, 9.4, 0, 0.075, 18, 0.075)
  put(satellite, gem, light, 0, 0, 0, 0.14, 0.24, 0.14)
  flare(satellite, 0, 2.2)
  const props = {}
  for (const k of ['book', 'chest', 'clock', 'soul', 'forge', 'cage', 'throne', 'breach', 'gate'])
    props[k] = group(root)
  const { book, chest, clock, soul, forge, cage, throne, breach, gate } = props
  for (const m of [book, chest, forge]) {
    put(m, pillar, stone, 0, 0.59, 0, 0.59, 0.8, 0.59)
    put(m, pillar, gold, 0, 0.98, 0, 0.68, 0.09, 0.68)
  }
  for (const s of [-1, 1]) {
    const page = group(book)
    page.position.set(s * 0.32, 1.26, 0)
    page.rotation.set(0.42, 0, s * 0.2)
    put(page, cube, leather, 0, 0, 0, 0.67, 0.11, 0.93)
    put(page, cube, paper, 0, 0.11, 0, 0.61, 0.12, 0.88)
    for (let j = 0; j < 8; j++)
      put(page, cube, leather, 0, 0.175, -0.32 + j * 0.085, 0.38 + sin(j) * 0.09, 0.008, 0.018)
    put(chest, cube, gold, s * 0.39, 1.35, 0, 0.058, 0.66, 0.79)
    put(chest, cube, iron, s * 0.63, 1.31, 0, 0.15, 0.22, 0.23)
    put(forge, cube, iron, s * 0.51, 1.29, 0, 0.13, 0.49, 0.78)
  }
  put(chest, cube, leather, 0, 1.32, 0, 1.23, 0.58, 0.75)
  put(chest, cube, gold, 0, 1.4, 0, 1.26, 0.045, 0.78)
  put(chest, cube, iron, 0, 1.36, 0.405, 0.23, 0.27, 0.052)
  put(chest, gem, light, 0, 1.38, 0.44, 0.04, 0.07, 0.03)
  put(forge, cube, iron, 0, 1.15, 0, 1.3, 0.25, 0.81)
  put(forge, cube, light, 0, 1.29, 0, 0.93, 0.08, 0.67)
  flare(forge, 1.46, 3.4)
  for (let i = -3; i <= 3; i++) {
    put(forge, gem, light, i * 0.13, 1.46, 0, 0.085, 0.24 + 0.15 * cos(i * 4), 0.12)
    put(throne, gem, stone, i * 0.34, 2, 0.0, 0.48, 3.4 - Math.abs(i) * 0.43, 0.37)
    put(throne, gem, gold, i * 0.34, 2, 0.24, 0.16, 3.47 - Math.abs(i) * 0.43, 0.09)
  }
  put(throne, cube, stone, 0, 0.64, 0.68, 2.1, 0.83, 1.44)
  for (const s of [-1, 1]) {
    put(throne, cube, gold, s * 0.93, 1.28, 0.69, 0.26, 0.54, 1.59)
    put(throne, cube, iron, s * 0.93, 1.5, 0.71, 0.27, 0.17, 1.63)
  }
  put(throne, plane, rune, 0, 3.1, 0.37, 1.12)
  const dial = group(clock)
  dial.position.y = 2.15
  for (let j = 0; j < 3; j++) put(dial, hoop, j === 1 ? light : gold, 0, 0, 0, 1.35 + j * 0.11)
  for (let j = 0; j < 24; j++) {
    const a = (TAU * j) / 24
    put(
      dial,
      cube,
      j % 3 ? gold : light,
      1.18 * sin(a),
      1.18 * cos(a),
      0,
      0.042,
      j % 3 ? 0.14 : 0.29,
      0.09,
    ).rotation.z = -a
  }
  put(dial, plane, rune, 0, 0, 0, 0.96)
  put(dial, gem, light, 0, 0.53, 0.09, 0.085, 0.94, 0.07)
  for (const g of [soul, cage, breach]) {
    const core = group(g)
    core.position.y = 1.84
    put(core, gem, light, 0, 0, 0, 0.21, 0.59, 0.21)
    put(core, hoop, gold, 0, 0, 0, 0.87)
    put(core, hoop, gold, 0, 0, 0, 0.91).rotation.y = 1.56
    flare(core, 0, 4)
  }
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    put(cage, pillar, iron, 1.24 * sin(a), 1.9, 1.24 * cos(a), 0.071, 3.4, 0.071)
  }
  put(cage, pillar, gold, 0, 3.61, 0, 1.34, 0.2, 1.34)
  put(breach, plane, rune, 0, 2.6, 0, 2.75)
  put(breach, hoop, gold, 0, 2.6, 0, 2.7)
  put(gate, hoop, gold, 0, 0, 0, 6.28)
  put(gate, hoop, light, 0, 0, 0, 6.06)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    put(gate, gem, light, sin(a) * 5.82, cos(a) * 5.82, 0, 0.09, i % 3 ? 0.3 : 0.76, 0.12).rotation.z =
      -a
  }
  const starfield = new T.BufferGeometry(),
    rand = seedRandom(62),
    positions = []
  for (let i = 0; i < 2100; i++) {
    const a = TAU * rand(),
      h = rand(),
      r = Math.sqrt(1 - h * h)
    positions.push(r * sin(a) * 350, 350 * h, r * cos(a) * 350)
  }
  starfield.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const stars = new T.Points(
    starfield,
    new T.PointsMaterial({
      size: 0.82,
      color: 0xf3e1ff,
      transparent: true,
      opacity: 0.66,
      fog: false,
      depthWrite: false,
    }),
  )
  scene.add(stars)
  function setSky(sky = 'normal') {
    const [bg, fog, sun, ash, density] = palettes[sky]
    world.sky.material.color.setHex(bg)
    scene.fog.color.setHex(fog)
    scene.fog.density = density
    world.sun.color.setHex(sun)
    stars.visible = sky === 'cosmos' || sky === 'eclipse'
    root.visible = satellite.visible = false
    return ash
  }
  function place(g, step) {
    root.visible = true
    root.position.set(g.x, g.y, g.z)
    root.rotation.y = Math.atan2(p.x - g.x, p.z - g.z)
    for (const [k, m] of Object.entries(props)) m.visible = k === step.prop
    plinth.visible = step.prop !== 'gate'
    satellite.visible = !!step.carry
    marker.position.y =
      step.prop === 'gate' ? 7 : step.prop === 'throne' ? 6.2 : step.prop === 'breach' ? 5.9 : 4.15
  }
  const radiance = new T.PointLight(0xffd48a, 0, 14)
  soul.add(radiance)
  function animate(t, phase, offering) {
    radiance.position.y = 2 + offering * 1.5
    radiance.intensity = offering * offering * 95
    soul.children[0].scale.setScalar(1 + offering * 1.8)
    marker.visible = offering === 0
    if (stars.visible) stars.position.copy(p)
    if (satellite.visible)
      satellite.position
        .copy(p)
        .add(new T.Vector3(0.74 * cos(t * 2), 1.85 + 0.19 * sin(t * 3), 0.74 * sin(t * 2)))
    marker.scale.setScalar(1 + 0.12 * sin(t * 3))
    ground.rotation.z = 0.4 * t
    dial.rotation.z = phase === undefined ? t * 0.5 : -phase * TAU
    gate.rotation.z = t * 0.14
    for (const g of [soul, cage, breach]) {
      g.children[0].rotation.set(0.31 * sin(t), t * 0.9, 0)
      g.children[0].position.y = 1.84 + 0.18 * sin(1.9 * t)
    }
    soul.children[0].position.y += offering * 1.5
  }
  setSky()
  return { place, animate, setSky }
}
