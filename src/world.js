import { art } from './assets'
import * as T from 'three'
import { addStorm } from './storm'
import { TAU, clamp, seedRandom, fb, height, fault, sites, dist, spawn, relics } from './terrain'
const { sin, cos, PI } = Math
const V = T.Vector3,
  C = T.Color
export function makeGlow() {
  const b = document.createElement('canvas')
  b.width = b.height = 128
  const c = b.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [s, a] of [
    [0, 1],
    [0.08, 0.78],
    [0.25, 0.32],
    [0.55, 0.09],
    [1, 0],
  ])
    g.addColorStop(s, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(b)
}
export async function buildWorld(scene, progress) {
  const random = seedRandom(47962),
    range = (a, b) => a + (b - a) * random()
  const tile = new T.TextureLoader(),
    assets = {}
  let done = 0
  await Promise.all(
    [
      'sky',
      ...['rocks_ground_09', 'rock_face_03', 'dark_rock_02', 'castle_brick_01'].flatMap((n) => [
        n + '_Diffuse',
        n + '_nor_gl',
      ]),
    ].map(async (key) => {
      let t = await tile.loadAsync(art(key + (key === 'sky' ? '.png' : '.jpg')))
      if (!key.endsWith('gl')) t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      assets[key] = t
      progress(++done * 6)
    }),
  )
  // Rotate the panoramic sky so the eclipse sits just east of the citadel.
  const skyGeo = new T.SphereGeometry(710, 80, 48)
  skyGeo.scale(-1, 1, 1)
  const sky = new T.Mesh(
    skyGeo,
    new T.MeshBasicMaterial({ map: assets.sky, fog: false, toneMapped: false }),
  )
  sky.rotation.order = 'XYZ'
  sky.rotation.y = -PI / 2 + 0.23
  sky.rotation.x = -0.246
  scene.add(sky)
  scene.fog = new T.FogExp2(0x77686a, 0.0048)
  const sun = new T.DirectionalLight(0xffbc83, 3.15),
    hemi = new T.HemisphereLight(0xc9dcff, 0x8d6451, 1.58)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 230 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(hemi, sun, sun.target)
  const glow = makeGlow()
  function material(name, color, roughness = 0.9) {
    return new T.MeshStandardMaterial({
      color,
      roughness,
      map: assets[name + '_Diffuse'],
      normalMap: assets[name + '_nor_gl'],
    })
  }
  const ground = material('rocks_ground_09', 0x969299),
    rock = material('rock_face_03', 0x62636a),
    wall = material('castle_brick_01', 0x72767c)
  const black = material('dark_rock_02', 0xa19690),
    ember = new T.MeshBasicMaterial({ color: 0xff9b41 })
  const time = { value: 0 }
  addStorm(scene, time, glow)
  // Keep the stone blocks at a consistent world scale across columns and arches.
  wall.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <uv_vertex>',
      `
   #include <uv_vertex>
   vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec2 repeats=max(vec2(1.),vec2(dims.x*.22,dims.y*.19));
   vMapUv*=repeats;vNormalMapUv*=repeats;
   `,
    )
  }

  ground.vertexColors = true
  ground.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.vertexShader =
      'attribute float heat; varying float vHeat; varying vec3 vP;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vHeat=heat; vP=position;',
      )
    s.fragmentShader =
      'uniform float clock; varying float vHeat; varying vec3 vP;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   if(vHeat>0.0){
     vec2 q=vP.xz;
     float crust=texture2D(map,q*.125+vec2(.013*clock,-.03*clock)).r;
     float v=vHeat+crust*.53+.06*sin(q.y*.39+q.x*.47+clock*1.2);
     vec3 fire=mix(vec3(1.,.036,.001),vec3(1.,.68,.105),smoothstep(.92,1.2,v));
     outgoingLight+=vec3(.53,.044,.004)*vHeat*vHeat*1.8;
     outgoingLight=mix(outgoingLight,fire,smoothstep(.69,.93,v));
   }
   #include <opaque_fragment>`,
      )
  }
  const plane = new T.PlaneGeometry(860, 860, 344, 344)
  plane.rotateX(-PI / 2)
  const { position: p, uv } = plane.attributes,
    colors = [],
    heat = []
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i),
      h = height(x, z)
    p.setY(i, h)
    uv.setXY(i, x * 0.16, z * 0.16)
    const f = fault(x, z),
      v = 0.69 + fb(x * 0.05, z * 0.05) * 0.65 + fb(x * 0.02, z * 0.02) * 0.46
    heat.push(clamp(0.91 - f * 0.115))
    colors.push(v, v * 0.98, v * 0.98)
  }
  plane.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  plane.setAttribute('heat', new T.Float32BufferAttribute(heat, 1))
  plane.computeVertexNormals()
  const land = new T.Mesh(plane, ground)
  land.receiveShadow = true
  scene.add(land)
  progress(62)
  const all = new Map(),
    tmp = new T.Object3D(),
    colliders = []
  function add(geometry, mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, tint = 1) {
    const key = geometry.uuid + mat.uuid + ':' + Math.floor(x / 160) + ':' + Math.floor(z / 160)
    if (!all.has(key)) all.set(key, { geometry, mat, items: [] })
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    all.get(key).items.push([tmp.matrix.clone(), tint])
  }
  const cube = new T.BoxGeometry(),
    spire = new T.CylinderGeometry(0.025, 0.5, 1, 8),
    column = new T.CylinderGeometry(0.47, 0.5, 1, 10)
  const rocks = Array.from({ length: 5 }, (_, i) => {
    let g = new T.IcosahedronGeometry(1, i < 2 ? 1 : 0),
      pos = g.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j),
        z = pos.getZ(j),
        y = pos.getY(j),
        v = 1 + fb(x * 2 + i * 5, y + z * 2) * 0.83
      pos.setXYZ(j, (x + y * 0.22) * v, y * v, z * v)
    }
    g.computeVertexNormals()
    return g
  })
  function solid(x, z, r, top) {
    colliders.push({ x, z, r, top })
  }
  function stone(x, z, s, y = height(x, z), float = false) {
    let h = s * range(0.32, 1.12)
    add(
      rocks[Math.floor(range(0, 5))],
      rock,
      x,
      y,
      z,
      s,
      h,
      s * range(0.6, 1.2),
      range(0, TAU),
      range(-0.45, 0.45),
      range(-0.5, 0.5),
      range(0.45, 1.09),
    )
    if (!float && s > 1.25) solid(x, z, s * 0.79, y + h)
  }
  function open(x, z, margin = 0) {
    return (
      dist({ x, z }, spawn) < 7 + margin ||
      sites.some((b) => dist({ x, z }, b) < 15 + margin) ||
      relics.some(([u, v]) => Math.hypot(x - u, z - v) < 4 + margin) ||
      (Math.abs(x) < 5 + margin && z > 40 && z < 136)
    )
  }
  for (let i = 0; i < 3400; i++) {
    let x = range(-346, 346),
      z = range(-346, 346),
      s = 0.3 + random() ** 3 * 7
    if (dist({ x, z }, spawn) < 17 + s || open(x, z, s) || fault(x, z) < 0) continue
    stone(x, z, s)
  }
  for (let i = 0; i < 3600; i++) {
    const x = i < 2300 ? range(-55, 55) : range(-214, 214),
      z = i < 2300 ? range(37, 168) : range(-214, 214)
    const s = 0.05 + random() ** 3 * 0.68
    stone(x, z, s, height(x, z) - 0.02)
  }
  for (let i = 0; i < 450; i++) {
    const a = range(0, TAU),
      r = range(330, 465),
      s = range(6, 20)
    add(
      rocks[i % 5],
      rock,
      r * cos(a),
      8,
      r * sin(a),
      s,
      s * range(0.85, 1.8),
      s,
      range(0, TAU),
      0,
      range(-0.2, 0.2),
    )
  }
  function tower(x, z, w, h, intact) {
    let y = height(x, z) - 5
    const sides = 8,
      r = w * 0.5,
      rot = range(0, PI)
    solid(x, z, r, y + h)
    add(column, wall, x, y + h * 0.5, z, w, h, w, rot)
    for (const t of [0.16, 0.77, 0.8, 0.96, 1])
      add(column, black, x, y + h * t, z, w * 1.12, w * 0.09, w * 1.12, rot)
    if (intact) add(spire, black, x, y + h + w * 1.3, z, w * 1.14, w * 2.6, w * 1.14, rot)
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides + rot,
        xx = x + sin(a) * r,
        zz = z + cos(a) * r
      let t = intact ? h * 1.03 : h * range(0.8, 1.21)
      add(cube, wall, xx, y + t * 0.5, zz, w * 0.109, t, w * 0.19, a)
      add(spire, black, xx, y + t + w * 0.25, zz, w * 0.15, w * 0.65, w * 0.15, a)
      for (let j = 0; j < 2; j++) {
        const b = a + 0.395
        add(
          cube,
          random() > 0.64 ? ember : black,
          x + sin(b) * r * 0.925,
          y + h * (0.61 + j * 0.27),
          z + cos(b) * r * 0.925,
          w * 0.064,
          h * 0.12,
          w * 0.07,
          b,
        )
      }
    }
  }
  // Traceried masonry arches are instanced so whole viaducts share draw calls.
  function arcade(x, z, angle, num, w, h) {
    const dx = cos(angle),
      dz = -sin(angle),
      base = height(x, z)
    for (let i = 0; i <= num; i++) {
      const X = x + dx * w * i,
        Z = z + dz * w * i,
        broken = random() < 0.22
      if (open(X, Z, 1)) continue
      const Y = base + h * (broken ? range(0.25, 0.78) : 1),
        foot = height(X, Z) - 3
      if (Y < foot + 1) continue
      solid(X, Z, w * 0.16, Y)
      add(cube, wall, X, (foot + Y) / 2, Z, w * 0.24, Y - foot, w * 0.31, angle)
      for (let k of [0, 1])
        add(cube, black, X, Y - w * 0.11 * k, Z, w * 0.29, w * 0.065, w * 0.37, angle)
      for (let j of [-1, 1]) {
        if (i + j < 0 || i + j > num || broken) continue
        for (let k = 0; k < 7; k++) {
          let a = ((k + 0.5) * PI) / 14,
            u = j * w * (0.5 - 0.403 * cos(a))
          add(
            cube,
            wall,
            X + dx * u,
            Y - w * (0.67 - 0.52 * sin(a)),
            Z + dz * u,
            w * 0.106,
            w * 0.137,
            w * 0.24,
            angle,
            0,
            -j * a,
          )
        }
      }
      if (!broken && i < num && random() < 0.7 && i % 3 !== 2)
        add(cube, wall, X + dx * w * 0.5, Y - w * 0.036, Z + dz * w * 0.5, w, w * 0.15, w * 0.32, angle)
      if (!broken) add(spire, black, X, Y + w * 0.21, Z, w * 0.15, w * 0.55, w * 0.15)
    }
  }
  for (const [x, z, w, h] of [
    [-27, 50, 6, 19],
    [14, 42, 5, 14],
    [8, -183, 15, 68],
    [32, -190, 12, 76],
    [55, -179, 11, 62],
    [-22, -150, 8, 47],
    [62, -136, 9, 45],
    [-197, -118, 10, 51],
    [-156, -125, 9, 34],
    [196, -85, 12, 42],
    [144, -75, 9, 53],
  ])
    tower(x, z, w, h, true)
  for (let i = 0; i < 66; i++) {
    let a = range(0, TAU),
      r = range(118, 318),
      x = r * sin(a),
      z = r * cos(a)
    if (!open(x, z, 8) && dist({ x, z }, spawn) > 62)
      tower(x, z, range(4, 13), range(17, 56), random() > 0.53)
  }
  for (const a of [
    [-142, 26, -0.32, 9, 13, 29],
    [35, 13, 0.32, 10, 14, 26],
    [-26, -142, 0.07, 8, 11, 35],
    [-216, -110, 0.2, 7, 11, 26],
    [143, -73, -0.5, 6, 10, 20],
    [-62, 173, 0.9, 7, 9, 15],
    [-38, 93, 0.16, 3, 8, 12],
    [13, 89, -0.24, 5, 8, 16],
  ])
    arcade(...a)
  for (let i = 0; i < 124; i++) {
    const x = range(-280, 280),
      z = range(-280, 280),
      a = range(0, TAU)
    if (open(x, z, 5) || dist({ x, z }, spawn) < 37) continue
    for (let j = 0; j < 6; j++) {
      let h = range(1, 9),
        X = x + cos(a) * j * 1.65,
        Z = z + sin(a) * j * 1.65,
        Y = height(X, Z)
      add(cube, wall, X, Y + h * 0.5 - 1, Z, 1.73, h + 1, 2, -a, 0, range(-0.08, 0.08))
      solid(X, Z, 1, Y + h)
    }
  }
  for (let i = 0; i < 180; i++) {
    const x = range(-285, 285),
      z = range(-271, 282),
      y = range(27, 110),
      s = range(0.3, 1.8) + random() ** 7 * 10
    stone(x, z, s, y, true)
    for (let j = 0; j < 4; j++)
      stone(x + range(-s, s), z + range(-s, s), s * 0.13, y - s * range(0.7, 2), true)
  }
  for (const { geometry, mat, items } of all.values()) {
    const mesh = new T.InstancedMesh(geometry, mat, items.length)
    items.forEach(([m, v], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new C(v, v, v))
    })
    mesh.castShadow = mesh.receiveShadow = mat !== ember
    mesh.computeBoundingSphere()
    scene.add(mesh)
  }
  progress(79)
  function tick(pos, t) {
    time.value = t
    sky.position.copy(pos)
    sun.position.copy(pos).add(new V(-57, 66, -71))
    sun.target.position.copy(pos)
  }
  // Barycentric interpolation follows the exact triangles underfoot.
  function surface(x, z) {
    const gx = (x + 430) / 2.5,
      gz = (z + 430) / 2.5,
      ix = Math.floor(gx),
      iz = Math.floor(gz)
    const u = gx - ix,
      v = gz - iz,
      j = iz * 345 + ix
    return u + v < 1
      ? p.getY(j) * (1 - u - v) + p.getY(j + 1) * u + p.getY(j + 345) * v
      : p.getY(j + 346) * (u + v - 1) + p.getY(j + 345) * (1 - u) + p.getY(j + 1) * (1 - v)
  }
  return { tick, colliders, sky, sun, hemi, glow, assets, surface }
}
