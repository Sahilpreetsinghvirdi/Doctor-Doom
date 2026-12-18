import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { art } from './assets'
import { seedRandom, clamp, road, dist, sites, spawn, relics, fault, TAU } from './terrain'
import { makeGround } from './ground'
import { addStorm } from './storm'
import { architecture } from './architecture'
import { wilds } from './wilds'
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
const { sin, cos, PI } = Math
const V = T.Vector3
export async function buildWorld(scene, progress) {
  const random = seedRandom(470),
    range = (a, b) => a + (b - a) * random(),
    materials = {},
    maps = {},
    geos = {},
    time = { value: 0 }
  let n = 0
  const files = [
    'sky.png',
    'twig.jpg',
    'twigAlpha.jpg',
    'cloth.webp',
    ...['ash', 'road', 'mason', 'rock', 'crag', 'slab', 'saint', 'log', 'trim'].flatMap((k) => [
      k + '.webp',
      k + 'N.webp',
      ...(['ash', 'road', 'mason'].includes(k) ? [k + 'R.webp'] : []),
    ]),
  ]
  const loader = new T.TextureLoader()
  await Promise.all([
    new GLTFLoader().loadAsync(art('ruins.glb')).then((g) => {
      g.scene.traverse((m) => {
        if (m.isMesh) geos[m.name] = m.geometry
      })
    }),
    ...files.map(async (file) => {
      const k = file.split('.')[0],
        tex = await loader.loadAsync(art(file))
      if (!k.endsWith('N') && !k.endsWith('R') && k !== 'twigAlpha') tex.colorSpace = T.SRGBColorSpace
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.anisotropy = 4
      maps[k] = tex
      progress((++n / files.length) * 66)
    }),
  ])
  const skyGeo = new T.SphereGeometry(730, 96, 64)
  skyGeo.scale(-1, 1, 1)
  const sky = new T.Mesh(
    skyGeo,
    new T.MeshBasicMaterial({ map: maps.sky, fog: false, toneMapped: false }),
  )
  sky.rotation.y = -PI / 2 + 0.24
  scene.add(sky)
  const reflection = document.createElement('canvas')
  reflection.width = 512
  reflection.height = 256
  reflection.getContext('2d').drawImage(maps.sky.image, 0, 0, 512, 256)
  const env = new T.CanvasTexture(reflection)
  env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = 0.66
  scene.environmentRotation.y = sky.rotation.y
  scene.fog = new T.FogExp2(0x717e89, 0.00255)
  const sun = new T.DirectionalLight(0xffd6a6, 3.13),
    hemi = new T.HemisphereLight(0xbed7ff, 0x725849, 1.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00012
  sun.shadow.normalBias = 0.034
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 240 })
  sun.shadow.camera.updateProjectionMatrix()
  const fill = new T.DirectionalLight(0xcbe2ff, 0.69)
  fill.position.set(24, 31, 40)
  scene.add(hemi, sun, sun.target, fill)
  const glow = makeGlow(),
    surface = makeGround(scene, maps, time)
  function stone(k, color, scale = 0) {
    const mat = new T.MeshStandardMaterial({
      color,
      map: maps[k],
      normalMap: maps[k + 'N'],
      roughness: 0.89,
    })
    if (scale) {
      mat.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          '#include <uv_vertex>',
          `
       #include <uv_vertex>
       vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
       vec2 tiles=vec2(mix(sz.x,sz.z,abs(normal.x)),mix(sz.y,sz.z,abs(normal.y)))*${scale.toFixed(4)};
       vMapUv=uv*tiles+fract(instanceMatrix[3].xz*.733);vNormalMapUv=vMapUv;`,
        )
      }
      mat.customProgramCacheKey = () => k + scale
    }
    return mat
  }
  for (const k of ['slab', 'crag', 'saint', 'log', 'rock'])
    materials[k] = stone(
      k,
      { log: 0xa2a6aa, slab: 0x979eac, crag: 0xa7adb8, rock: 0xbfc6ca, saint: 0xd5d5cc }[k],
    )
  materials.rock = new T.MeshStandardMaterial({
    map: maps.slab,
    normalMap: maps.slabN,
    color: 0x767981,
    roughness: 0.73,
    side: T.DoubleSide,
  })
  materials.wall = stone('mason', 0x969ca6, 0.26)
  materials.trim = stone('trim', 0xbcbec4, 0.38)
  materials.roof = stone('slab', 0x4e5762, 0.24)
  materials.coal = new T.MeshBasicMaterial({ color: new T.Color(2, 0.42, 0.065) })
  const colliders = [],
    batches = new Map(),
    tmp = new T.Object3D(),
    lod = []
  function solid(x, z, r, top) {
    colliders.push({ x, z, r, top })
  }
  function add(geo, mat, x, y, z, w, h, d, yaw = 0, rx = 0, rz = 0, tint = 1, limit = 0) {
    const g = typeof geo === 'string' ? geos[geo] : geo,
      m = typeof mat === 'string' ? materials[mat] : mat
    const id = g.id + ':' + m.id + ':' + limit
    if (!batches.has(id)) batches.set(id, { g, m, entries: [], limit })
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    tmp.rotation.set(rx, yaw, rz, 'YXZ')
    tmp.updateMatrix()
    batches.get(id).entries.push({ mx: tmp.matrix.clone(), x, z, tint })
  }
  function scan(tag, x, z, w, h, d, yaw, y, rx = 0, rz = 0, tint = 1, limit = 0) {
    const mat = tag.startsWith('rock') ? 'rock' : tag
    const split = geos[tag + 'L1'] && w > 2.8 ? Math.max(32, w * 2.2) : 0
    if (split) add(tag + 'L0', mat, x, y, z, w, h, d, yaw, rx, rz, tint, split)
    add(
      geos[tag + 'L1'] ? tag + 'L1' : tag + 'L0',
      mat,
      x,
      y,
      z,
      w,
      h,
      d,
      yaw,
      rx,
      rz,
      tint,
      split ? -split : limit,
    )
  }
  function clear(x, z, m = 0) {
    return (
      road(x, z) > 3 + m &&
      sites.every((b) => dist({ x, z }, b) > 14 + m) &&
      relics.every(([u, v]) => Math.hypot(u - x, v - z) > 4 + m) &&
      dist(spawn, { x, z }) > 6 + m
    )
  }
  const ctx = { add, solid, scan, clear, random, range, surface, maps, time, materials, scene, glow }
  architecture(ctx)
  progress(76)
  wilds(ctx)
  progress(86)
  addStorm(scene, time, glow)
  const c = new T.Color()
  function assign(mesh, j, entry) {
    const { mx, tint } = entry
    mesh.setMatrixAt(j, mx)
    mesh.setColorAt(j, tint.isColor ? tint : c.setRGB(tint, tint, tint))
  }
  for (const { g, m, entries, limit } of batches.values()) {
    const mesh = new T.InstancedMesh(g, m, entries.length)
    mesh.castShadow = m !== materials.coal && !m.transparent
    mesh.receiveShadow = true
    entries.forEach((e, j) => assign(mesh, j, e))
    mesh.computeBoundingSphere()
    if (limit) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      lod.push({ mesh, entries, limit })
    }
    scene.add(mesh)
  }
  let lx = 1e4,
    lz = 1e4
  function tick(pos, t) {
    time.value = t
    sky.position.copy(pos)
    sun.position.copy(pos).add(new V(-39, 46, -87))
    sun.target.position.copy(pos)
    if ((pos.x - lx) ** 2 + (pos.z - lz) ** 2 > 4) {
      lx = pos.x
      lz = pos.z
      for (const { mesh, entries, limit } of lod) {
        let j = 0
        for (const e of entries) {
          const d = (e.x - lx) ** 2 + (e.z - lz) ** 2
          if (limit > 0 ? d <= limit ** 2 : d > limit ** 2 && d < 126000) assign(mesh, j++, e)
        }
        mesh.count = j
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
  return { tick, colliders, sky, sun, hemi, glow, assets: maps, surface }
}
