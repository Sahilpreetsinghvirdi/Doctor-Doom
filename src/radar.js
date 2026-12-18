import { clamp, sites, road, fault, relics, TAU } from './terrain'

const gold = '#ffc36c',
  mint = '#79f4bc'
const { cos, sin, abs, hypot } = Math
const circle = (c, r, x = 0, y = 0) => {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
}
// The parchment, roads and building footprints are shared by the live scope
// and full map. Only the crop and the moving markers change while exploring.
function survey(world) {
  const paper = document.createElement('canvas')
  const n = (paper.width = paper.height = 704)
  const c = paper.getContext('2d'),
    img = c.createImageData(n, n)
  const h = world.surface
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i - 352,
        z = j - 352,
        k = (j * n + i) * 4
      if (x * x + z * z > 340 * 340) continue
      const y = h(x, z),
        slope = h(x + 2, z + 2) - y
      const contour = Math.abs(((y + 99) % 3) - 1.5) < 0.19 ? 15 : 0
      const l = clamp(41 + y * 0.58 + slope * 5 + contour, 15, 91)
      const river = fault(x, z)
      const path = Math.min(
        road(x, z),
        Math.abs(z - 56 + abs(x) * (x < 0 ? 0.85 : 0.66) - 4 * sin(x * 0.073)) * 0.79,
      )
      const rgb =
        river < 0.5
          ? [161, 77, 48]
          : river < 1.75
            ? [89, 55, 42]
            : path < 1.85
              ? [183, 166, 128]
              : path < 2.95
                ? [20, 25, 23]
                : [l * 0.85, l * 1.02, l * 0.96]
      img.data[k] = rgb[0]
      img.data[k + 1] = rgb[1]
      img.data[k + 2] = rgb[2]
      img.data[k + 3] = 255
    }
  c.putImageData(img, 0, 0)
  c.translate(352, 352)
  c.lineWidth = 0.92
  for (const { x, z, r } of world.colliders) {
    if (r < 0.65 || hypot(x, z) > 338) continue
    c.fillStyle = r < 2 ? '#656a5f' : '#191f1c'
    c.strokeStyle = r < 2 ? '#20231d' : '#858372'
    const w = Math.max(2, r * 1.55)
    c.fillRect(x - w / 2, z - w / 2, w, w)
    c.strokeRect(x - w / 2, z - w / 2, w, w)
  }
  c.strokeStyle = '#cebb8755'
  c.lineWidth = 1.4
  for (const { x, z } of sites) {
    circle(c, 12, x, z)
    c.stroke()
    circle(c, 15, x, z)
    c.stroke()
  }
  return paper
}
function jewel(c, x, y, size, color, inset = false) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.PI * 0.25)
  c.fillStyle = '#18201d'
  c.strokeStyle = '#110f0a'
  c.lineWidth = 2.6
  c.fillRect(-size, -size, 2 * size, 2 * size)
  c.strokeRect(-size, -size, 2 * size, 2 * size)
  c.strokeStyle = color
  c.lineWidth = 1.7
  c.strokeRect(-size, -size, 2 * size, 2 * size)
  if (!inset) {
    c.fillStyle = color
    c.fillRect(-size * 0.55, -size * 0.55, size * 1.1, size * 1.1)
  }
  c.restore()
}
export function createRadar(canvas, state, battle) {
  const paper = survey(state.world)
  const c = canvas.getContext('2d')
  canvas.width = canvas.height = 520
  const shade = c.createRadialGradient(0, 0, 26, 0, 0, 90)
  shade.addColorStop(0, '#00000000')
  shade.addColorStop(0.74, '#0b16151a')
  shade.addColorStop(1, '#000a0acc')
  let last = -1,
    shown = 100,
    trail = 100,
    range = 61,
    uri
  const stroke = (r, a, b, color, w) => {
    c.beginPath()
    c.arc(0, 0, r, a, b)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  function render(obj, found, broken, reset) {
    const { p, yaw, time, fly, hp } = state
    if (!reset && time >= last && time - last < 0.032) return
    const dt = clamp(time - last, 0, 0.1)
    last = time
    if (reset) {
      shown = trail = hp
      range = fly ? 107 : 61
    }
    shown += (hp - shown) * (1 - Math.exp(-20 * dt))
    trail = Math.max(shown, trail - dt * 18)
    range += ((fly ? 107 : 61) - range) * (1 - Math.exp(-4 * dt))
    const unit = 84 / range
    c.setTransform(2.5, 0, 0, 2.5, 260, 260)
    c.clearRect(-104, -104, 208, 208)
    circle(c, 98)
    c.fillStyle = '#0a1011d1'
    c.fill()
    c.save()
    circle(c, 84)
    c.clip()
    c.fillStyle = '#14191a'
    c.fillRect(-85, -85, 170, 170)
    c.save()
    c.rotate(-yaw)
    c.scale(unit, unit)
    c.drawImage(paper, -352 - p.x, -352 - p.z)
    c.restore()
    c.fillStyle = shade
    c.fillRect(-86, -86, 172, 172)
    const fov = c.createLinearGradient(0, 0, 0, -79)
    fov.addColorStop(0, '#e4f4dfa3')
    fov.addColorStop(1, '#d8ffed00')
    c.fillStyle = fov
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-57, -83)
    c.lineTo(57, -83)
    c.closePath()
    c.fill()
    const point = (x, z, edge = 0) => {
      const dx = x - p.x,
        dz = z - p.z,
        d = hypot(dx, dz) * unit
      if (!edge && d > 81) return
      const k = edge && d > edge ? (edge * unit) / d : unit
      return [(dx * cos(yaw) + dz * sin(yaw)) * k, (dz * cos(yaw) - dx * sin(yaw)) * k]
    }
    const marker = (x, z, r, col) => {
      const q = point(x, z)
      if (q) jewel(c, ...q, r, col)
    }
    if (!state.story)
      relics.forEach(([x, z], i) => {
        if (!found.includes(i)) marker(x, z, 3.4, mint)
      })
    if (!state.story)
      sites.forEach((site, i) => {
        if (site !== obj && !broken.includes(i) && i < 3) marker(site.x, site.z, 4.2, gold)
      })
    for (const e of battle.enemies) {
      if (e.hp <= 0) continue
      const q = point(e.pos.x, e.pos.z)
      if (!q) continue
      circle(c, e.boss ? 6 : 3.7, ...q)
      c.fillStyle = '#fb6646'
      c.fill()
      c.lineWidth = 1.5
      c.strokeStyle = '#38100e'
      c.stroke()
    }
    if (obj) {
      const [x, y] = point(obj.x, obj.z, 67)
      circle(c, 10 + ((time * 5) % 5), x, y)
      c.strokeStyle = '#f9cd7e88'
      c.lineWidth = 1.1
      c.stroke()
      jewel(c, x, y, 6.7, gold)
    }
    c.beginPath()
    c.moveTo(0, -11)
    c.lineTo(7, 8)
    c.lineTo(0, 4.8)
    c.lineTo(-7, 8)
    c.closePath()
    c.fillStyle = '#fff9e7'
    c.lineWidth = 2.8
    c.strokeStyle = '#111716'
    c.stroke()
    c.fill()
    c.restore()
    stroke(84, 0, TAU, '#bcb58da8', 1.1)
    stroke(97.4, 0, TAU, '#ddceae9c', 1.05)
    for (let i = -11; i <= 11; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 22
      c.beginPath()
      c.moveTo(87 * cos(a), 87 * sin(a))
      c.lineTo((i % 3 === 0 ? 94 : 90) * cos(a), (i % 3 === 0 ? 94 : 90) * sin(a))
      c.strokeStyle = i % 3 === 0 ? '#e5d8c0' : '#b6b9ac89'
      c.lineWidth = i % 3 === 0 ? 1.5 : 1
      c.stroke()
    }
    const northRadius = cos(yaw) < -0.91 ? 85 : 89,
      northX = -sin(yaw) * northRadius,
      northY = -cos(yaw) * northRadius
    circle(c, 8, northX, northY)
    c.fillStyle = '#0d1617'
    c.fill()
    c.fillStyle = '#f7dfac'
    c.font = '600 11px Barlow, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('N', northX, northY)
    const start = 0.036,
      span = Math.PI - 0.072
    stroke(90.6, start, start + span, '#33423b', 7)
    if (trail > 0) stroke(90.6, start + span * (1 - trail / 100), start + span, '#ffc896', 7)
    c.shadowBlur = 5
    c.shadowColor = hp < 26 ? '#f84835' : '#3a966b'
    if (shown > 0.1)
      stroke(90.6, start + span * (1 - shown / 100), start + span, hp < 26 ? '#ff7459' : '#97dec1', 5.2)
    c.shadowBlur = 0
    for (let i = 1; i < 5; i++)
      stroke(90.6, start + (span * i) / 5 - 0.009, start + (span * i) / 5 + 0.009, '#121e1bcc', 7)
    if (battle.ward > 0) stroke(81, Math.PI * (1 - battle.ward / 4), Math.PI, '#a0f7ff', 3)
  }
  function map() {
    uri ??= paper.toDataURL()
    const { found, broken } = battle.data()
    const marker = (x, z, text, color) =>
      `<span style="left:${50 + x / 7.04}%;top:${50 + z / 7.04}%;color:${color}">${text}</span>`
    if (state.story) {
      const g = state.story.goal
      return `<div class="cartography" style="background-image:url(${uri})">${marker(g.x, g.z, '◆', gold)}${marker(state.p.x, state.p.z, '<b style="transform:rotate(' + state.yaw + 'rad)">▲</b>', '#fff')}</div><div class="legend"><span style="color:${gold}">◆　${g.name}</span><span>▲　Doom</span></div>`
    }
    return `<div class="cartography" style="background-image:url(${uri})">${sites.map(({ x, z }, i) => marker(x, z, broken.includes(i) || (i === 3 && state.won) ? '✓' : ['I', 'II', 'III', 'IV'][i], gold)).join('')}${relics.map(([x, z], i) => (found.includes(i) ? '' : marker(x, z, '◆', mint))).join('')}${marker(state.p.x, state.p.z, '<b style="transform:rotate(' + state.yaw + 'rad)">▲</b>', '#fff')}</div><div class="legend">${sites.map(({ name }, i) => '<span>' + ['I', 'II', 'III', 'IV'][i] + '　' + name + '</span>').join('')}<span style="color:#71ffd0">◆　Relic</span><span>▲　Doom</span></div>`
  }
  return { render, map }
}
