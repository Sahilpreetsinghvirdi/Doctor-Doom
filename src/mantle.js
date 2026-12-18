import * as T from 'three'
import { art } from './assets'

// Weave and embroidery use one UV island. The same texture travels with the GLB.
export async function mantle() {
  const weave = await new T.ImageLoader().loadAsync(art('cloth.webp'))
  const fabric = document.createElement('canvas')
  fabric.width = 768
  fabric.height = 1024
  const c = fabric.getContext('2d')
  c.fillStyle = '#114b33'
  c.fillRect(0, 0, 768, 1024)
  const fade = c.createLinearGradient(0, 0, 0, 1024)
  fade.addColorStop(0, '#030b067f')
  fade.addColorStop(0.28, '#00160906')
  fade.addColorStop(0.79, '#04130d52')
  fade.addColorStop(1, '#100e0cb3')
  c.fillStyle = fade
  c.fillRect(0, 0, 768, 1024)
  c.strokeStyle = '#928362'
  c.lineWidth = 3
  for (const d of [14, 22, 41]) c.strokeRect(d, -10, 768 - 2 * d, 1024 - d)
  for (const side of [1, -1]) {
    c.save()
    c.translate(384, 0)
    c.scale(side, 1)
    c.lineWidth = 2
    for (let i = 0; i < 53; i++) {
      c.beginPath()
      c.moveTo(352, 19 * i)
      c.lineTo(360, 19 * i + 10)
      c.lineTo(352, 19 * i + 19)
      c.lineTo(344, 19 * i + 10)
      c.closePath()
      c.stroke()
    }
    c.strokeStyle = '#968963'
    for (const r of [87, 94, 110]) {
      c.beginPath()
      c.ellipse(0, 290, r * 1.37, r, 0, -1.57, 1.57)
      c.stroke()
    }
    c.lineWidth = 6
    c.stroke(new Path2D('M0 153 L22 262 L0 430 L50 298 L166 209 L94 302 L42 358 L0 430'))
    c.lineWidth = 3
    c.stroke(new Path2D('M0 520 V320 L14 275 L0 153 M0 81 L10 155 L0 168 M166 209 L55 254 L0 194'))
    c.restore()
  }
  c.globalCompositeOperation = 'overlay'
  c.globalAlpha = 0.62
  c.fillStyle = c.createPattern(weave, 'repeat')
  c.fillRect(0, 0, 768, 1024)
  const map = new T.CanvasTexture(fabric)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const mat = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.87,
    bumpMap: map,
    bumpScale: 0.2,
  })
  const geo = new T.PlaneGeometry(1, 1, 56, 32)
  const mesh = new T.Mesh(geo, mat)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  const pos = geo.attributes.position,
    matrix = new T.Matrix4(),
    pin = new T.Vector3()
  const { cos, sin } = Math
  let drag = 0,
    gust = 0
  function update(dt, t, hips, chest, flow, air, bank) {
    drag = T.MathUtils.damp(drag, flow, 5, dt)
    gust = T.MathUtils.damp(gust, bank, 4, dt)
    hips.updateMatrix()
    chest.updateMatrix()
    matrix.multiplyMatrices(hips.matrix, chest.matrix)
    // Pin each strip to a moving shoulder. Waves travel toward the hem as airspeed rises.
    for (let j = 0; j <= 56; j++) {
      const u = j / 28 - 1
      pin.set(u * 136, 206 - 12 * u * u, -93 + 32 * u * u - 6 * cos(18 * u)).applyMatrix4(matrix)
      const tear = 13 * sin(37 * u) + 5 * cos(83 * u) + 18 * cos(7 * u) + 18 * Math.pow(sin(21 * u), 8)
      for (let i = 0; i <= 32; i++) {
        const v = i / 32,
          q = v * v
        const phase = t * 3.4 - 6 * v + 1.6 * u
        const billow =
          sin(phase) + 0.45 * cos(t * 6.6 - v * 8 - u * 3) + 0.12 * cos(t * 9 - v * 14 + u * 8)
        const flare = 1 + drag * 0.42 + 0.15 * air
        const sweep = (0.65 + 0.35 * cos(t * 1.1)) * sin(phase * 0.57)
        const pleat = cos(17 * u + sin(phase) * v * 1.7 + v * 3) + 0.44 * sin(31 * u + phase * 0.44)
        const x =
          pin.x + u * (98 * v + 51 * q) * flare + q * (98 * sweep + 32 * billow + 56 * drag - 202 * gust)
        const y =
          pin.y -
          v * 701 +
          102 * drag * Math.sin(2.85 * v) +
          q * (29 * billow + tear * Math.pow(v, 4) + drag * 479 + 54 * air + u * gust * 90) +
          16 * v * pleat
        const z =
          pin.z -
          (92 + drag * 65) * sin(2.2 * v) -
          v * (76 + drag * 576 + 18 * air) -
          (10 + 22 * v) * pleat -
          v * 38 * billow +
          v * u * u * 36
        pos.setXYZ(i * 57 + j, x, Math.max(y, 21), z)
      }
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  return { mesh, update }
}
