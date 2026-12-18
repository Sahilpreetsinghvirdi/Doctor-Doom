import * as T from 'three'
import { TAU, sites, road, dist, spine } from './terrain'
const { cos, sin, PI } = Math

// Masonry is constructed course by course. Each arch stone spans two
// points on a pair of intersecting circular arcs.
export function architecture(ctx) {
  const { add, scan, solid, surface, range, random, maps, time } = ctx
  const box = new T.BoxGeometry(),
    point = new T.CylinderGeometry(0.009, 0.5, 1, 8),
    socket = new T.CylinderGeometry(0.48, 0.5, 1, 8)
  const dark = new T.MeshStandardMaterial({ color: 0x080a0c, roughness: 0.9 })
  const gold = new T.MeshStandardMaterial({ color: 0x88562a, metalness: 0.72, roughness: 0.46 })
  const flag = new T.PlaneGeometry(1, 1, 9, 22)
  const fabric = new T.MeshStandardMaterial({ color: 0x862520, roughness: 0.92, side: T.DoubleSide })
  fabric.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.uniforms.weave = { value: maps.cloth }
    s.vertexShader =
      'uniform float clock;varying vec2 st;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    st=uv; float fall=1.-uv.y;
    float phase=fall*5.-clock*2.2+instanceMatrix[3].x*.4;
    transformed.z+=fall*.13*sin(phase+uv.x*4.)+.036*sin(uv.x*17.+fall*2.);
    transformed.x+=fall*fall*(.36+.26*sin(phase)+.08*sin(clock*5.));
    transformed.y+=fall*.024*cos(phase+uv.x*5.);`,
      )
    s.fragmentShader =
      'uniform sampler2D weave;varying vec2 st;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    float u=abs(st.x-.5),v=st.y;
    float thread=texture2D(weave,st*vec2(1.,2.3)).r;
    if(v<.16*u+.07*abs(sin(st.x*45.))+.11*pow(sin(st.x*92.),8.))discard;
    if(abs(u-.43)<.012||abs(u-abs(v-.63)*1.45)<.024&&u<.32||abs(u-.025)<.015&&v>.25&&v<.93)diffuseColor.rgb=vec3(.48,.259,.08);
    diffuseColor.rgb*=.65+thread*6.;`,
      )
  }
  function block(x, y, z, w, h, d, r = 0, mat = 'wall', lean = 0, tint = 1, lim = 0) {
    add(box, mat, x, y, z, w, h, d, r, 0, lean, tint, lim)
  }
  function pedestal(x, z, w, h, base = surface(x, z), r = 0) {
    block(x, base + h * 0.5 - 0.9, z, w, h + 1.8, w, r)
    for (const [dy, scale] of [
      [0, 1.24],
      [-0.16, 1.11],
      [-0.28, 1.18],
    ])
      block(x, base + h + w * dy, z, w * scale, w * 0.15, w * scale, r, 'trim')
    solid(x, z, w * 0.57, base + h)
  }
  function statue(x, z, s, yaw = 0, base = surface(x, z)) {
    pedestal(x, z, s * 0.61, s * 0.39, base, yaw)
    scan('saint', x, z, s * 0.76, s, s * 0.76, yaw, base + s * 0.93, 0, 0, 1.1)
  }
  function pillar(x, z, y, top, w, rot, banner = false) {
    const h = top - y
    if (h < 1) return
    block(x, top - h * 0.5 - 0.65, z, w, h + 1.3, w, rot)
    for (let j of [-1, 1]) {
      const u = j * w * 0.38
      add(
        socket,
        'trim',
        x + cos(rot) * u + sin(rot) * w * 0.48,
        top - h * 0.5,
        z - sin(rot) * u + cos(rot) * w * 0.48,
        w * 0.25,
        h,
        w * 0.25,
        rot,
      )
    }
    for (const [row, m] of [
      [-0.04, 1.39],
      [-0.22, 1.18],
      [-0.31, 1.26],
      [-0.95, 1.11],
    ]) {
      block(x, top + w * row, z, w * m, w * 0.13, w * m, rot, 'trim')
    }
    if (banner) {
      block(
        x + sin(rot) * w * 0.76,
        top - 0.28,
        z + cos(rot) * w * 0.76,
        w * 0.94,
        0.086,
        0.086,
        rot,
        gold,
      )
      add(
        flag,
        fabric,
        x + sin(rot) * w * 0.78,
        top - w * 1.1 - 0.28,
        z + cos(rot) * w * 0.78,
        w * 0.78,
        w * 2.2,
        w,
        rot,
      )
    }
    solid(x, z, w * 0.56, top)
  }
  function arcade(x, z, ang, w, h, num, broken = [], flags = false) {
    const y = surface(x, z),
      dx = cos(ang),
      dz = -sin(ang)
    for (let i = 0; i <= num; i++) {
      const X = x + dx * i * w,
        Z = z + dz * i * w,
        base = surface(X, Z),
        top = y + h
      const crack = broken.includes(i),
        cap = crack ? base + range(0.27, 0.67) * (top - base) : top
      if (road(X, Z) < 1.4 && dist({ x: X, z: Z }, { x: 0, z: 128 }) < 40) continue
      pillar(X, Z, base - 2, cap, w * 0.28, ang, flags && !crack && i % 2 === 0)
      if (!crack && random() < 0.62) {
        block(X, cap + 0.12 * w, Z, 0.215 * w, w * 0.24, 0.215 * w, ang, 'trim')
        add(point, 'roof', X, cap + 0.475 * w, Z, 0.25 * w, 0.59 * w, 0.25 * w, ang)
      } else {
        for (let k = 0; k < 4; k++)
          block(
            X + range(-0.08, 0.08) * w,
            cap + 0.12,
            Z + range(-0.08, 0.08) * w,
            0.11 * w,
            range(0.06, 0.18) * w,
            0.13 * w,
            ang,
            'wall',
            range(-0.22, 0.22),
          )
      }
      if (crack) continue
      for (let j of [-1, 1]) {
        if (i + j < 0 || i + j > num) continue
        const N = 10,
          stop = broken.includes(i + j) ? Math.floor(range(2, 7)) : N
        for (let k = 0; k < stop; k++) {
          const a = ((k + 0.5) * PI) / (3 * N),
            u = j * w * (0.09 + 0.82 * (1 - cos(a)))
          const xx = X + dx * u,
            yy = top + w * 0.82 * sin(a),
            zz = Z + dz * u
          block(
            xx,
            yy,
            zz,
            w * 0.17,
            w * 0.094,
            w * 0.245,
            ang,
            k % 5 === 0 ? 'trim' : 'wall',
            -j * a,
            range(0.74, 1.1),
          )
          block(xx, yy, zz, w * 0.099, w * 0.093, w * 0.292, ang, 'trim', -j * a, 0.86, 135)
        }
      }
    }
  }
  function tower(x, z, w, h, y, broken = false) {
    let top = y + h,
      base = Math.min(surface(x, z) - 4, y - 4)
    const W = w * 0.5
    block(x, (top + base) / 2, z, w, top - base, w)
    solid(x, z, w * 0.62, top)
    for (const k of [0.27, 0.72, 0.76, 0.96, 0.995])
      block(x, y + h * k, z, w * 1.095, 0.061 * w, w * 1.095, 0, 'trim')
    if (!broken) add(point, 'roof', x, top + w * 1.03, z, w * 1.28, 2.1 * w, w * 1.28, PI / 8)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const a = x + W * i,
          b = z + W * j,
          H = broken ? top + range(-0.4, 0.65) * w : top + 0.32 * w
        block(a, (H + base) / 2, b, 0.22 * w, H - base, 0.22 * w)
        block(a, H, b, 0.266 * w, 0.088 * w, 0.266 * w, 0, 'trim')
        add(point, 'roof', a, H + w * 0.29, b, 0.28 * w, 0.65 * w, 0.28 * w)
      }
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2
      for (let i = -1; i <= 1; i++) {
        const u = i * w * 0.206,
          X = x + cos(a) * u + sin(a) * W,
          Z = z - sin(a) * u + cos(a) * W
        const hot = random() < 0.22
        block(X, y + h * 0.58, Z, w * 0.092, h * 0.22, w * 0.016, a, hot ? 'coal' : dark)
        block(X, y + h * 0.862, Z, w * 0.12, h * 0.14, w * 0.018, a, dark)
        if (random() < 0.5)
          block(
            X + cos(a) * w * 0.097,
            y + h * 0.57,
            Z - sin(a) * w * 0.097,
            w * 0.052,
            h * 0.31,
            w * 0.094,
            a,
            'trim',
          )
      }
    }
  }
  const rim = new T.TorusGeometry(1, 0.066, 8, 40),
    glass = new T.CircleGeometry(1, 48)
  const amber = new T.MeshBasicMaterial({ color: 0xd16b3c })
  const glassMat = new T.MeshStandardMaterial({
    color: 0x493933,
    emissive: 0x371406,
    metalness: 0.43,
    roughness: 0.32,
  })
  function windowRose(x, y, z, r) {
    add(glass, glassMat, x, y, z - 0.03, r, r, r)
    for (const k of [0.24, 0.79, 1]) add(rim, 'trim', x, y, z + 0.15, r * k, r * k, r * 0.92)
    for (let j = 0; j < 14; j++) {
      const a = (TAU * j) / 14
      const X = x + r * 0.51 * cos(a),
        Y = y + r * 0.51 * sin(a)
      add(rim, gold, X, Y, z + 0.24, r * 0.28, r * 0.114, r * 0.26, 0, 0, a)
      add(glass, amber, X, Y, z + 0.08, r * 0.22, r * 0.08, r * 0.21, 0, 0, a)
      block(
        x + r * 0.62 * cos(a + 0.2244),
        y + r * 0.62 * sin(a + 0.2244),
        z + 0.1,
        0.74 * r,
        0.037 * r,
        r * 0.14,
        0,
        'trim',
        a + 0.2244,
      )
    }
  }
  function citadel(x, z, scale, y) {
    // Cathedral nave with paired towers and lower flying buttresses.
    const s = scale
    block(x, y + 11 * s, z, 26 * s, 40 * s, 39 * s)
    solid(x, z, 16 * s, y + 32 * s)
    for (const i of [-1, 1]) {
      block(x + i * 6.8 * s, y + 34 * s, z, 18 * s, 2.1 * s, 42 * s, 0, 'roof', -i * 0.73)
      tower(x + i * 14 * s, z + 18 * s, 8 * s, 46 * s, y, i > 0)
      for (let k = -2; k <= 2; k++) {
        const Z = z + k * 7.7 * s
        block(x + i * 16 * s, y + 18 * s, Z, s * 2.35, s * 18, s * 1.65, 0, 'trim', i * 0.53)
        block(x + i * 21 * s, y + 6 * s, Z, 3 * s, 26 * s, 3 * s)
        add(point, 'roof', x + i * 21 * s, y + 23 * s, Z, s * 3.5, s * 10, s * 3.5)
      }
    }
    tower(x, z - 9 * s, 11 * s, 55 * s, y)
    for (let i = -3; i <= 3; i++) {
      block(
        x + i * s * 2.3,
        y + 10 * s,
        z + 19.6 * s,
        1.4 * s,
        21 * s,
        s * 0.28,
        0,
        i % 3 === 0 ? 'coal' : dark,
      )
    }
    windowRose(x, y + 25 * s, z + 20 * s, 4.64 * s)
  }
  citadel(17, -199, 1.18, 38)
  for (const [x, z, w, h] of [
    [-10, -180, 7, 37],
    [44, -181, 7, 40],
    [-17, -220, 7, 42],
    [69, -183, 8, 29],
    [56, -137, 6, 26],
    [-150, -124, 7, 34],
    [-180, -136, 8, 38],
    [191, -86, 10, 41],
    [203, -54, 7, 24],
    [-46, 34, 6, 29],
    [61, 28, 8, 33],
    [79, 145, 9, 27],
    [-57, 191, 8, 23],
  ]) {
    tower(x, z, w, h, surface(x, z), random() < 0.52)
  }
  for (const a of [
    [-101, 23, -0.15, 12, 18, 6, [1, 4]],
    [26, 41, 0.38, 12, 17, 6, [2, 5]],
    [-27, -138, 0.04, 11, 16, 8, [2, 5], true],
    [-203, -117, -0.08, 11, 12, 6, [4], true],
    [144, -83, -0.52, 12, 15, 5, [1, 4]],
    [-53, 181, 0.95, 11, 12, 5, [1]],
    [-33, 88, 0.2, 9, 8, 3, [1], true],
    [10, 90, -0.21, 8, 7, 4, [2], true],
    [-31, 159, 0.01, 10, 13, 6, [1, 4]],
    [-20, 36, 0, 8, 8, 3, [1]],
  ])
    arcade(...a)
  for (const [x, z, s, r] of [
    [-7.6, 117, 6.2, 0.55],
    [7, 111, 4.5, -0.76],
    [-17, 57, 6, 0.23],
    [3.5, 55, 6, -0.3],
    [-192, -94, 9, 1.2],
    [152, -42, 7, 0.7],
    [5, -165, 8, 0.2],
    [36, -166, 8, -0.43],
  ])
    statue(x, z, s, r)
  // Causeway above the ravine is lined with toppled piers, chipped stones and ironwork.
  for (const side of [-1, 1])
    for (let j = 0; j < 26; j++) {
      const z = 138 - j * 2.35,
        x = spine(z) + side * range(3.75, 4.85),
        y = surface(x, z)
      if (random() > 0.72) continue
      const h = range(0.24, 1.48)
      block(x, y + h * 0.5 - 0.47, z, 1.2, h + 0.94, 2.25, range(-0.16, 0.16), 'wall', range(-0.1, 0.1))
      if (j % 6 === 0) pillar(x, z, y, y + range(1.6, 5.1), 1.26, -side * 0.74, j % 12 === 0)
      else block(x, y + h, z, 1.43, 0.28, 2.25, range(-0.15, 0.15), 'trim', range(-0.25, 0.25))
      solid(x, z, 0.78, y + h)
    }
  for (let i = 0; i < 60; i++) {
    const x = range(-238, 238),
      z = range(-211, 215),
      r = range(0, PI)
    if (!ctx.clear(x, z, 6)) continue
    const L = Math.floor(range(3, 9))
    for (let k = 0; k < L; k++) {
      const u = x + 2 * k * cos(r),
        v = z - 2 * k * sin(r),
        y = surface(u, v)
      if (!ctx.clear(u, v)) continue
      const h = range(1, 5)
      block(u, y + h * 0.5 - 0.7, v, 2.1, h + 1.4, 1.6, r, 'wall', range(-0.12, 0.12))
      for (let a = -1; a <= 1; a++)
        block(
          u + a * 0.63 * cos(r),
          y + h,
          v - a * 0.63 * sin(r),
          0.7,
          range(0.26, 1.05),
          1.65,
          r,
          'trim',
          range(-0.25, 0.25),
          0.83,
          120,
        )
      solid(u, v, 1.1, y + h)
    }
  }
  for (let j = 0; j < 430; j++) {
    const z = range(68, 150),
      x = spine(z) + (j % 2 ? 1 : -1) * range(2.2, 6.6),
      w = range(0.14, 0.74)
    block(
      x,
      surface(x, z) + 0.04,
      z,
      w,
      w * 0.55,
      w * 0.78,
      random() * PI,
      'trim',
      range(-0.76, 0.76),
      range(0.45, 0.92),
      56,
    )
  }

  // A procession of carved posts marks the final climb. Vary the silhouette of each district.
  for (let i = 0; i < 13; i++) {
    const z = -66 - i * 5.3
    for (const side of [-1, 1]) {
      const x = spine(z) + side * 5.14,
        y = surface(x, z)
      if (i === 4 || i === 10) continue
      if (i % 4 === 0) statue(x + side * 1.85, z, 5.7, -side * 1.12)
      else {
        pedestal(x, z, 1.14, 1.74, y)
        add(socket, 'roof', x, y + 1.96, z, 1.07, 0.41, 1.07)
        add(point, 'coal', x, y + 2.35, z, 0.54, 0.63, 0.54)
        block(x + side * 0.52, y - 0.44, z, 1.38, 2.63, 5.36, 0, 'wall', 0, 0.7)
      }
    }
  }
  // The western ruined apse and its surviving window.
  block(-172, 22, -127, 22, 31, 4)
  windowRose(-172, 31, -124.74, 4.68)
  for (let i = -3; i <= 3; i++) {
    const h = 4.2 + Math.sin(i * 2.3) * 3.6
    block(-172 + i * 2.9, 37 + h * 0.5, -127, 2.85, h, 4, 0, 'wall', 0, 0.86)
    block(-172 + i * 2.1, 19, -124.85, 1.17, 12, 0.4, 0, dark)
    solid(-172 + i * 3, -127, 2.48, 38 + h)
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 0.56 - 2.24,
      x = 168 + Math.sin(a) * 23,
      z = -55 - Math.cos(a) * 23,
      y = surface(x, z)
    const h = 5 + 6 * (1 + Math.cos(k * 3.2))
    pillar(x, z, y - 3, y + h, 3.2, -a, k % 2 === 0)
    add(point, 'roof', x, y + h + 2.5, z, 3.4, 5.6, 3.4, -a)
    if (k % 2 === 0) statue(168 + Math.sin(a) * 18, -55 - Math.cos(a) * 18, 5, -a)
  }
  for (let i = -12; i <= 12; i++) {
    if (Math.abs(i) < 3) continue
    const z = 146 + Math.cos(i * 0.23) * 12
    block(i * 4, surface(i * 4, z) + 0.1, z, 3.1, 2.3, 4.2, 0.12, 'wall', 0, 0.81, 135)
    solid(i * 4, z, 1.64, surface(i * 4, z) + 1.22)
  }
}
