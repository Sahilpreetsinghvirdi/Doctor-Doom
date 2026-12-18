import * as T from 'three'
import { TAU, fb, road, fault, spine, clamp, sites, dist } from './terrain'
const { cos, sin } = Math
function forestMesh(rand) {
  const wood = [],
    leaves = [],
    uv = [],
    tuv = []
  const branch = (a, b, w, v) => {
    const dir = b.clone().sub(a).normalize(),
      f = new T.Vector3(0, 0, 1).cross(dir).normalize(),
      u = f.clone().cross(dir)
    const pt = (i, p, r) =>
      p
        .clone()
        .addScaledVector(f, cos((i * TAU) / 5) * r)
        .addScaledVector(u, sin((i * TAU) / 5) * r)
    for (let j = 0; j < 5; j++) {
      const A = pt(j, a, w),
        B = pt(j + 1, a, w),
        C = pt(j, b, v),
        D = pt(j + 1, b, v)
      for (const x of [A, B, C, B, D, C]) wood.push(...x.toArray())
      uv.push(0.1, 0, 0.28, 0, 0.1, 1, 0.28, 0, 0.28, 1, 0.1, 1)
    }
  }
  const p = new T.Vector3()
  let a = p
  for (let i = 0; i < 8; i++) {
    const b = new T.Vector3(0.015 * sin(i), 0.125 * (i + 1), 0.008 * sin(i * 1.7))
    branch(a, b, 0.024 - i * 0.003, 0.022 - i * 0.003)
    a = b
  }
  for (let i = 0; i < 64; i++) {
    const t = i / 64,
      h = 0.115 + t * 0.88,
      r = (1 - t * 0.86) * (rand() * 0.1 + 0.118),
      A = i * 2.4 + rand() * 0.53
    const f = new T.Vector3(cos(A), 0, sin(A)),
      u = new T.Vector3(-sin(A), 0, cos(A))
    const base = new T.Vector3(0, h, 0),
      end = base.clone().addScaledVector(f, r)
    end.y -= r * (0.16 + rand() * 0.42)
    if (i % 3 === 0) branch(base, end, 0.007 * (1 - t), 0.001)
    for (let j = 0; j < 2; j++) {
      const l = j ? 0.21 : 0.04,
        bend = u.clone().multiplyScalar(r * (j ? 0.26 : 0.53))
      bend.y = j ? r * 0.62 : r * 0.07
      const q = base.clone().lerp(end, l),
        b = end.clone().addScaledVector(f, 0.35 * r)
      const left = q.clone().sub(bend),
        right = q.clone().add(bend),
        L = b.clone().sub(bend),
        R = b.clone().add(bend)
      for (const x of [left, right, L, L, right, R]) leaves.push(...x.toArray())
      tuv.push(0.32, 0.195, 0.642, 0.195, 0.32, 0.612, 0.32, 0.612, 0.642, 0.195, 0.642, 0.612)
    }
  }
  function pack(verts, uv) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
  }
  return [pack(wood, uv), pack(leaves, tuv)]
}
export function wilds(ctx) {
  const { add, solid, surface, scan, clear, random, range, maps, time, materials } = ctx
  const [trunk, needles] = forestMesh(random)
  const foliage = new T.MeshStandardMaterial({
    map: maps.twig,
    alphaMap: maps.twigAlpha,
    alphaTest: 0.32,
    color: 0xabbacd,
    side: T.DoubleSide,
    roughness: 0.93,
  })
  const bark = new T.MeshStandardMaterial({ map: maps.log, color: 0x524541, side: T.DoubleSide })
  function tree(x, z, h, dead = false) {
    const y = surface(x, z) - 0.48,
      yaw = random() * TAU,
      lean = range(-0.115, 0.115)
    const shade = range(0.58, 1.12)
    add(trunk, bark, x, y, z, h, h, h, yaw, lean, lean, shade, 175)
    if (!dead) add(needles, foliage, x, y, z, h, h, h, yaw, lean, lean, shade, 178)
    if (h > 6) solid(x, z, 0.024 * h, y + h * 0.7)
  }
  for (let i = 0; i < 1650; i++) {
    const x = range(-290, 290),
      z = range(-283, 294)
    if (!clear(x, z, 1) || fault(x, z) < 7 || fb(x * 0.019, z * 0.019) < 0.13) continue
    tree(x, z, range(4.2, 15.2), random() < 0.24)
  }
  for (const [x, z, h] of [
    [-10, 124, 14],
    [12, 126, 12],
    [9, 121, 6],
    [-12, 118, 9],
    [16, 117, 12],
    [-23, 83, 18],
    [13, 91, 12],
    [-7, 101, 5],
    [-5.5, 112, 7],
    [5.6, 116, 9],
    [-6, 142, 12],
    [7, 148, 10],
  ])
    tree(x, z, h, h === 7 || h === 9)
  function rock(x, z, w, h, d, tag, y = surface(x, z), a = range(0, TAU), tilt = 0) {
    scan(tag, x, z, w, h, d, a, y + h * 0.19, range(-0.09, 0.09), tilt, range(0.63, 1.13))
    if (w > 2.6 && w < 27) solid(x, z, Math.min(w, d) * 0.41, y + h * 0.58)
  }
  // Stratified walls framing the playable basin. Face the valley to expose the scan's weathered side.
  for (let i = 0; i < 103; i++) {
    const a = (i * TAU) / 103,
      r = range(339, 391),
      x = sin(a) * r,
      z = cos(a) * r
    const h = range(23, 68) * (0.9 + 0.32 * cos(5 * a)) * (Math.abs(x) < 145 ? 0.5 : 1)
    rock(
      x,
      z,
      range(65, 151),
      h,
      range(29, 64),
      'crag',
      surface(x, z) - 8,
      Math.PI + a,
      range(-0.32, 0.32),
    )
  }
  for (const [u, v, w, h, angle] of [
    [-88, 92, 60, 47, 1.3],
    [83, 61, 56, 53, -1.3],
    [-42, 26, 33, 24, 1],
    [21, -194, 51, 42, 0],
    [-156, -123, 44, 28, 0.2],
    [193, -75, 42, 30, -0.6],
    [-60, 194, 52, 46, 2.3],
    [72, 176, 57, 38, -2.4],
    [117, -149, 46, 33, -1.8],
  ]) {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        x = u + sin(a) * w * 0.48,
        z = v + cos(a) * w * 0.38
      if (!clear(x, z, 6)) continue
      rock(
        x,
        z,
        w * range(0.52, 1.28),
        h * range(0.6, 1.15),
        w * 0.42,
        'crag',
        surface(x, z) - 6,
        angle + range(-0.56, 0.56),
        range(-0.44, 0.44),
      )
    }
  }
  for (let i = 0; i < 620; i++) {
    const x = range(-325, 325),
      z = range(-317, 310),
      w = range(3, 15)
    if (!clear(x, z, w * 0.48) || fault(x, z) < 2.4) continue
    rock(
      x,
      z,
      w,
      w * range(0.54, 1.19),
      w * 0.73,
      i % 4 ? 'slab' : 'crag',
      surface(x, z) - 0.5,
      random() * TAU,
      range(-0.55, 0.55),
    )
  }
  for (let j = 0; j < 68; j++) {
    const z = range(63, 166),
      x = spine(z) + (j % 2 ? 1 : -1) * range(6, 21),
      w = range(2.1, 6.6)
    rock(
      x,
      z,
      w,
      w * range(0.6, 1.1),
      w * 0.85,
      'slab',
      surface(x, z) - 0.32,
      range(-0.32, 0.32),
      range(-0.48, 0.48),
    )
  }
  for (let i = 0; i < 110; i++) {
    const x = range(-240, 240),
      z = range(-250, 230),
      s = range(2.8, 7)
    if (clear(x, z, 1))
      scan(
        'log',
        x,
        z,
        s,
        s * 0.19,
        s * 0.23,
        random() * TAU,
        surface(x, z) + s * 0.04,
        0,
        range(-0.22, 0.22),
        1,
        66,
      )
  }
  // Clumps of fractured gravel, each retaining UVs from one of three stones.
  for (let i = 0; i < 9700; i++) {
    const z = i < 1600 ? range(57, 152) : range(-265, 265)
    const x = i < 1600 ? spine(z) + range(-14, 14) : range(-264, 264)
    const w = (0.06 + random() ** 3 * (i < 1600 ? 0.87 : 2.35)) * (road(x, z) < 2.4 ? 0.19 : 1)
    scan(
      'rock' + (i % 3),
      x,
      z,
      w,
      w * 0.59,
      w * 0.93,
      random() * TAU,
      surface(x, z),
      0,
      range(-0.35, 0.35),
      range(0.63, 1.22),
      w < 0.4 ? 23 : 68,
    )
  }
  const tufts = new T.BufferGeometry(),
    verts = [],
    colors = []
  for (let i = 0; i < 22; i++) {
    const x = range(-0.49, 0.49),
      z = range(-0.49, 0.49),
      a = random() * TAU,
      u = cos(a) * 0.012,
      v = sin(a) * 0.012,
      h = range(0.14, 0.63)
    verts.push(x - u, 0, z - v, x + u, 0, z + v, x + v * 9, h, z - u * 9)
    colors.push(0.08, 0.06, 0.03, 0.062, 0.045, 0.02, 0.27, 0.18, 0.092)
  }
  tufts.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  tufts.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const grass = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  grass.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.vertexShader =
      'uniform float clock;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.x+=position.y*(.32+.18*sin(instanceMatrix[3].x*1.6+clock*3.+position.z));
   `,
      )
  }
  for (let i = 0; i < 21000; i++) {
    const z = i < 4700 ? range(68, 152) : range(-257, 253),
      x = i < 4700 ? spine(z) + range(-26, 26) : range(-260, 260)
    if (road(x, z) < range(1.82, 3.6) || fault(x, z) < 4 || fb(x * 0.17, z * 0.17) < -0.09) continue
    const s = range(0.31, 1.14)
    add(
      tufts,
      grass,
      x,
      surface(x, z) - 0.058,
      z,
      1.16,
      s,
      1.16,
      random() * TAU,
      0,
      0,
      range(0.12, 0.54),
      42,
    )
  }

  // Thickets at the tree line, with gaps on both sides of the causeways.
  for (const [cx, cz] of [
    [-153, -76],
    [191, -15],
    [133, -43],
    [52, -110],
    [-17, -105],
    [23, 226],
    [-71, 231],
    [127, 168],
  ]) {
    for (let i = 0; i < 43; i++) {
      const x = cx + range(-23, 23),
        z = cz + range(-27, 27)
      if (clear(x, z, 2) && fault(x, z) > 6) tree(x, z, range(4, 15), i % 6 === 0)
    }
  }
}
