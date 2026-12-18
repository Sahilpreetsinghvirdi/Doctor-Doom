import { mantle } from './mantle'
import { art } from './assets'
import * as T from 'three'
import { TAU } from './terrain'
const { sin, cos, abs, pow } = Math
// Joint locations and plate profiles are measured in half-resolution reference pixels.
// Each ring has its own center, depth, width and armor UV strip.
export async function createDoom() {
  const map = await new T.TextureLoader().loadAsync(art('armor.png'))
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const armor = new T.MeshStandardMaterial({ map, roughness: 0.38, metalness: 0.38, side: T.DoubleSide })
  const cloth = new T.MeshStandardMaterial({ map, color: 0xcfffdd, roughness: 0.87, side: T.DoubleSide })
  const green = new T.MeshStandardMaterial({ color: 0x124b32, roughness: 0.78, side: T.DoubleSide })
  const silver = new T.MeshStandardMaterial({ color: 0xc2a06d, roughness: 0.44, metalness: 0.52 })
  const root = new T.Group(),
    rig = new T.Group()
  root.add(rig)
  rig.scale.setScalar(0.00208)
  function joint(parent, x, y, z = 0) {
    let g = new T.Group()
    g.userData = { x, y, z }
    const o = parent.userData
    g.position.set(x - o.x, o.y - y, z - o.z)
    parent.add(g)
    return g
  }
  rig.userData = { x: 230, y: 978, z: 0 }
  const hips = joint(rig, 230, 453),
    chest = joint(hips, 230, 380),
    head = joint(chest, 230, 166)
  function mesh(parent, g, m) {
    const item = new T.Mesh(g, m)
    item.castShadow = true
    item.receiveShadow = true
    parent.add(item)
    return item
  }
  function shell(parent, material, rings, power = 1, adjust = null) {
    let verts = [],
      uv = [],
      faces = [],
      seg = 32
    const o = parent.userData
    for (let j = 0; j < rings.length; j++) {
      const [y, x, w, d, z = 0, ty = y, tx = x, tw = w] = rings[j]
      for (let i = 0; i < seg; i++) {
        let a = (i * TAU) / seg,
          u = Math.sign(sin(a)) * pow(abs(sin(a)), power),
          v = Math.sign(cos(a)) * pow(abs(cos(a)), power)
        let P = [x + w * u - o.x, o.y - y, z + v * d - o.z, (tx + tw * u * 0.97) / 477, 1 - ty / 1000]
        if (adjust) adjust(P, u, v, j, a)
        verts.push(...P.slice(0, 3))
        uv.push(P[3], P[4])
        if (j) {
          const b = j * seg + i,
            c = j * seg + ((i + 1) % seg)
          faces.push(b - seg, b, c, c, c - seg, b - seg)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(faces)
    g.computeVertexNormals()
    return mesh(parent, g, material)
  }
  shell(
    chest,
    cloth,
    [
      [145, 230, 30, 34],
      [167, 230, 100, 64],
      [186, 230, 131, 70],
      [223, 230, 109, 79],
      [266, 230, 102, 74],
      [320, 230, 95, 66],
      [379, 230, 89, 58],
      [426, 230, 86, 54],
    ],
    0.8,
  )
  shell(
    hips,
    armor,
    [
      [370, 231, 91, 62],
      [379, 231, 94, 67],
      [387, 231, 94, 67],
      [392, 231, 92, 65],
      [412, 231, 92, 65],
      [422, 231, 95, 68],
      [432, 231, 94, 67],
      [440, 231, 90, 63],
    ],
    0.78,
  )
  shell(
    hips,
    cloth,
    [
      [429, 230, 90, 63],
      [453, 230, 100, 72],
      [501, 230, 111, 79],
      [555, 230, 120, 87],
      [596, 230, 125, 92],
    ],
    0.8,
    (v, u, w, j, a) => {
      v[2] += sin(13 * a) * j * 1.5
      v[1] -= j * j * 1.2 * sin(5 * a)
    },
  )
  // Angular brow, cheek plates, projecting nose and recessed eye sockets
  shell(
    head,
    armor,
    [
      [27, 229, 18, 26, 5],
      [48, 229, 37, 39, 12],
      [70, 229, 43, 45, 14],
      [88, 229, 44, 44, 14],
      [102, 229, 43, 49, 14],
      [112, 229, 41, 51, 15],
      [119, 229, 40, 48, 14],
      [145, 229, 36, 45, 15],
      [159, 229, 26, 36, 16],
      [165, 229, 19, 24, 11],
    ],
    0.69,
    (v, u, w, j) => {
      if (w > 0 && j >= 2 && j <= 5) v[2] += Math.max(0, 1 - abs(u) * 3) * ((j - 2) * 5 + 1)
    },
  )
  // The cowl is a folded, open-front hood rather than a solid helmet.
  const hood = [
    [8, 230, 5, 10],
    [12, 230, 24, 31],
    [24, 230, 40, 45],
    [42, 230, 51, 59],
    [70, 230, 59, 65],
    [107, 230, 69, 70],
    [137, 230, 81, 75],
    [158, 230, 89, 76],
    [175, 230, 70, 52],
  ]
  const hv = [],
    hu = [],
    hf = []
  hood.forEach(([y, x, w, d], j) => {
    for (let k = 0; k <= 48; k++) {
      let t = k / 48,
        edge = j < 3 ? 0 : Math.min((j - 2) * 0.265, 0.88),
        a = edge + (TAU - 2 * edge) * t
      let fold = sin(a * 9 + 0.1 * j) * 2.4 + sin(15 * a) * 2
      let px = sin(a) * (w + fold),
        py = 166 - y - (1 - Math.abs(2 * t - 1)) * (j < 2 ? 12 : 0),
        pz = cos(a) * d + fold + Math.max(0, 1 - Math.min(t, 1 - t) * 10) * Math.min(42, j * 12)
      hv.push(px, py, pz)
      hu.push(0.3 + t * 0.036, 0.905 - j * 0.008)
      let b = j * 49 + k
      if (j && k) hf.push(b - 50, b - 1, b, b, b - 49, b - 50)
    }
  })
  const hg = new T.BufferGeometry()
  hg.setIndex(hf)
  hg.setAttribute('position', new T.Float32BufferAttribute(hv, 3))
  hg.setAttribute('uv', new T.Float32BufferAttribute(hu, 2))
  hg.computeVertexNormals()
  mesh(head, hg, green)
  const liner = mesh(head, new T.SphereGeometry(1, 24, 18), green)
  liner.position.set(0, 98, -11)
  liner.scale.set(50, 59, 46)
  shell(
    chest,
    cloth,
    [
      [149, 230, 63, 63],
      [161, 230, 94, 71],
      [169, 230, 121, 78],
      [181, 230, 136, 79],
      [195, 230, 135, 84],
      [210, 230, 113, 81],
      [220, 230, 92, 75],
    ],
    0.8,
  )
  const arms = [],
    legs = []
  for (const s of [-1, 1]) {
    const side = (v) => 230 + s * v
    const a = joint(chest, side(124), 219),
      el = joint(a, side(160), 357),
      hand = joint(el, side(177), 484)
    const hip = joint(hips, side(54), 464),
      knee = joint(hip, side(60), 692),
      ankle = joint(knee, side(61), 874)
    arms.push({ a, el, hand, s })
    legs.push({ hip, knee, ankle, s })
    function limb(parent, m, rings, e = 1) {
      shell(
        parent,
        m,
        rings.map(([y, x, w, d, z = 0, ty = y, tx = x, tw = w]) => [
          y,
          side(x),
          w,
          d,
          z,
          ty,
          side(tx),
          tw,
        ]),
        e,
      )
    }
    limb(
      a,
      armor,
      [
        [176, 113, 5, 5],
        [185, 123, 25, 34],
        [206, 131, 31, 49],
        [243, 135, 31, 50],
        [250, 135, 32, 50],
        [258, 135, 32, 49],
        [269, 135, 28, 44],
      ],
      0.8,
    )
    limb(a, armor, [
      [231, 135, 28, 39],
      [267, 137, 30, 37],
      [288, 141, 32, 38],
      [301, 145, 33, 39],
      [337, 155, 31, 35],
      [351, 158, 32, 35],
      [364, 160, 28, 29],
      [379, 161, 14, 18],
    ])
    limb(
      el,
      armor,
      [
        [338, 157, 20, 22],
        [348, 160, 30, 30],
        [366, 162, 31, 35],
        [381, 166, 34, 38],
        [391, 166, 34, 37],
        [458, 175, 25, 29],
        [477, 177, 25, 28],
        [485, 177, 24, 27],
      ],
      0.79,
    )
    limb(hand, armor, [
      [473, 177, 21, 19],
      [493, 177, 22, 26],
      [517, 178, 21, 27],
      [532, 178, 18, 23],
      [539, 178, 13, 10],
    ])
    for (let k = 0; k < 4; k++) {
      const u = k * 10 - 15
      limb(hand, armor, [
        [516, 178, 6, 7, u, 516, 178, 6],
        [538, 179, 6, 7, u, 538, 179, 6],
        [556, 175, 6, 7, u + 1, 556, 175, 6],
        [568, 164, 6, 7, u + 5, 568, 164, 6],
        [578, 159, 3, 3, u + 8, 578, 159, 3],
      ])
    }
    limb(hand, armor, [
      [489, 164, 6, 7, 14],
      [502, 156, 9, 10, 18],
      [524, 146, 8, 9, 21],
      [535, 142, 4, 6, 22],
    ])
    limb(hip, cloth, [
      [444, 53, 42, 49],
      [490, 56, 52, 58],
      [534, 58, 54, 57],
      [587, 60, 50, 48],
      [641, 57, 45, 41],
      [691, 59, 39, 37],
      [714, 60, 33, 33],
    ])
    // The visible forward boot supplies matching plates for both legs.
    function legPlate(parent, profile) {
      shell(
        parent,
        armor,
        profile.map(([y, w, d, z, ty, tx = 183, tw = w]) => [y, side(60), w, d, z, ty, tx, tw]),
        0.78,
      )
    }
    legPlate(knee, [
      [649, 32, 32, 2, 655],
      [659, 40, 42, 4, 662],
      [686, 42, 48, 7, 686],
      [719, 40, 43, 4, 719],
      [730, 37, 37, 0, 730],
      [740, 36, 36, 0, 739],
    ])
    legPlate(knee, [
      [713, 34, 38, -1, 715],
      [735, 40, 43, -3, 739],
      [769, 41, 48, -7, 767],
      [815, 34, 36, -4, 812, 188, 33],
      [866, 28, 28, 0, 863, 193, 26],
      [899, 28, 30, 0, 895, 194, 26],
    ])
    legPlate(ankle, [
      [862, 28, 29, 0, 863, 193, 26],
      [883, 31, 35, 4, 883, 194, 28],
      [909, 33, 44, 13, 910, 195, 28],
      [929, 34, 61, 28, 930, 191, 28],
      [949, 35, 78, 45, 949, 186, 28],
      [966, 36, 79, 46, 966, 186, 30],
      [977, 34, 76, 45, 978, 187, 29],
      [978, 1, 1, 46, 978, 187, 1],
    ])
    const medal = mesh(chest, new T.CylinderGeometry(24, 24, 6, 32), silver)
    medal.position.set(67 * s, 181, 77)
    medal.rotation.x = 1.37
    const rim = mesh(chest, new T.TorusGeometry(21, 1.9, 6, 32), silver)
    rim.position.copy(medal.position)
    rim.position.z += 4
    const crest = mesh(chest, new T.OctahedronGeometry(14), silver)
    crest.position.copy(rim.position)
    crest.scale.set(0.74, 1, 0.43)
    const fold = mesh(chest, new T.SphereGeometry(1, 24, 16), green)
    fold.scale.set(60, 27, 62)
    fold.position.set(85 * s, 193, -47)
    fold.rotation.z = -s * 0.18
  }
  const cape = await mantle()
  rig.add(cape.mesh)
  let step = 0,
    cycle = 0
  const { damp, lerp } = T.MathUtils
  function update(dt, t, moving, fly, cast, boost, motion = {}) {
    const {
      air = +fly,
      sprint = +boost,
      bank = 0,
      fall = 0,
      aim = 0,
      skill = 0,
      pitch = 0,
      travel = +moving,
    } = motion
    step = damp(step, travel, 15, dt)
    cycle += dt * (10 + 4 * sprint) * (0.64 + 0.36 * step)
    const run = step * (1 - air),
      glide = air * step,
      wave = sin(cycle),
      bob = cos(cycle * 2)
    const drive = glide * (0.42 + sprint * 0.58),
      guard = skill === 2 ? cast : 0
    const attack = Math.max(cast, aim * 0.71)
    hips.position.set(
      10 * run * wave,
      525 + sin(t * 2) * 2 + (bob * 15 - 13) * run - 63 * fall - 12 * guard,
      0,
    )
    hips.rotation.set(
      0.07 * run + drive * 0.75,
      0.13 * wave * run,
      -bank * 0.36 + 0.044 * wave * run,
      'YXZ',
    )
    chest.rotation.set(
      0.12 * run + drive * 0.31 + 0.25 * fall + 0.16 * guard - 0.1 * cast,
      -0.35 * wave * run + attack * (skill === 4 ? 0 : 0.32),
      -0.036 * wave * run - 0.16 * bank,
    )
    head.rotation.set(
      -0.13 * run - drive * 0.79 + pitch * attack - 0.11 * guard,
      sin(t * 0.89) * 0.09 * (1 - attack) + 0.19 * wave * run - 0.32 * attack,
      0.15 * bank,
    )
    for (const { hip, knee, ankle, s } of legs) {
      const phase = wave * s,
        lift = Math.max(0, cos(cycle) * s)
      const stride = 0.73 + 0.16 * sprint
      hip.rotation.x =
        run * (phase * stride - 0.19 - 0.24 * lift) -
        fall * 0.59 +
        air * (s * 0.33 - 0.14 + drive * 0.18) -
        guard * 0.18
      hip.rotation.z = s * (0.045 + 0.06 * air + 0.15 * guard)
      knee.rotation.x =
        run * (0.16 + 1.19 * lift ** 1.6) +
        air * (0.45 - s * 0.27 + drive * 0.17) +
        fall * 1.09 +
        guard * 0.24
      ankle.rotation.x = run * (0.25 * phase + 0.28 * lift) + air * (0.39 + 0.37 * drive) - fall * 0.5
    }
    for (const { a, el, hand, s } of arms) {
      let shoulder = 0.07 + run * (0.37 - 0.79 * wave * s) + air * (0.15 + 0.8 * drive)
      let spread =
        0.02 + 0.05 * run + air * (0.4 - 0.17 * drive + 0.09 * sin(t * 1.64 + s)) + 0.23 * fall
      let bend = -0.19 - run * (0.84 + 0.19 * cos(cycle) * s) - air * 0.18
      let twist = 0
      let amount = cast
      if (skill === 3 && s < 0) {
        shoulder = lerp(shoulder, -2.74, amount)
        bend = lerp(bend, -0.39, amount)
        spread += amount * 0.3
      } else if (skill === 4 || skill === 2) {
        spread += amount * (skill === 2 ? 0.53 : 1.13)
        shoulder = lerp(shoulder, skill === 2 ? -0.95 : -1.15, amount)
        bend = lerp(bend, skill === 2 ? -1.05 : -0.31, amount)
        twist = -s * amount * 0.45
      } else if (s < 0) {
        shoulder = lerp(shoulder, -1.38 - drive * 0.94 + pitch, attack)
        bend = lerp(bend, -0.26, attack)
        twist = -0.25 * attack
      } else spread += attack * 0.27
      a.rotation.set(shoulder, twist, spread, 'YXZ')
      a.rotation.z *= s
      el.rotation.x = bend
      hand.rotation.set(-0.35 * attack, 0, -s * (0.12 + attack * 0.24))
    }
    cape.update(dt, t, hips, chest, run * (0.44 + 0.13 * sprint) + glide * 0.91, air, bank)
  }
  update(0, 0, false, false, 0, false)
  return { root, update, hand: arms[0].hand, feet: legs.map((l) => l.ankle) }
}
