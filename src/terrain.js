// The same surface function drives the ground, enemy navigation and player physics.
export const TAU = Math.PI * 2,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const spawn = { x: 0, z: 128 }
export const sites = [
  { x: -8, z: 52, name: 'Fallen Gate', color: 0xff9445 },
  { x: -172, z: -92, name: 'Hollow Basilica', color: 0xa990ff },
  { x: 168, z: -55, name: 'Crown of Cinders', color: 0xff5831 },
  { x: 20, z: -151, name: 'The Black Throne', color: 0x99daff },
]
export const relics = [
  [-68, 150],
  [98, 104],
  [14, -46],
  [250, -174],
  [-255, -32],
  [-90, -215],
  [5, 260],
]
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const seedRandom = (s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
const random = seedRandom(471),
  noise = Float32Array.from({ length: 65536 }, () => random() - 0.5)
const n = (x, y) => noise[(x & 255) + ((y & 255) << 8)]
function smooth(v) {
  return v * v * (3 - 2 * v)
}
export function fb(x, y) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = smooth(x - a),
    v = smooth(y - b)
  return (
    (1 - v) * (n(a, b) * (1 - u) + n(a + 1, b) * u) + v * (n(a, b + 1) * (1 - u) + n(a + 1, b + 1) * u)
  )
}
export function fault(x, z) {
  const a = x - 26 - Math.sin(z * 0.033) * 15 - 9 * Math.cos(z * 0.083) - 0.155 * (z - 100)
  const b = z + 34 + Math.sin(x * 0.04) * 14 + Math.sin(x * 0.085) * 5
  const c = x + 98 + Math.sin(z * 0.047) * 13 + 0.42 * z
  const d = Math.min(Math.abs(a), Math.abs(b), Math.abs(c))
  return d + fb(x * 0.18, z * 0.18) * 4 + fb(x * 0.035, z * 0.035) * 5 - 2.6
}
export function height(x, z) {
  const r = Math.hypot(x, z)
  let y =
    fb(x * 0.012, z * 0.012) * 26 +
    fb(x * 0.033, z * 0.033) * 9 +
    fb(x * 0.08, z * 0.08) * 2 +
    fb(x * 0.22, z * 0.22) * 0.6
  y +=
    19 * Math.exp(-((x * x + (z - 144) ** 2) / 2300)) +
    24 * Math.exp(-(((x - 20) ** 2 + (z + 165) ** 2) / 5400))
  y += clamp((r - 280) / 90, 0, 1.5) * (22 + fb(x * 0.022, z * 0.022) * 50 + fb(x * 0.08, z * 0.08) * 9)
  // Keep the arena edges navigable with a shallow approach.
  for (const s of sites) {
    const d = (x - s.x) ** 2 + (z - s.z) ** 2
    if (d < 1400) y += ((s === sites[3] ? 24 : 1) - y) * smooth(clamp((1400 - d) / 1250))
  }
  return y - 2.2 * smooth(clamp(1 - fault(x, z) * 0.31))
}
