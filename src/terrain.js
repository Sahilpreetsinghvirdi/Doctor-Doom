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
// The old king's road descends from the ridge and splits at the gate.
export const spine = (z) => -4 + 4.45 * Math.sin((z - 99) * 0.052) + Math.max(0, 38 - z) * 0.115
export function road(x, z) {
  return Math.min(
    Math.abs(x - spine(z)),
    Math.abs(z - (56 - Math.abs(x) * 0.78 + 6 * Math.sin(x * 0.076))) * 0.78,
  )
}
export function fault(x, z) {
  const rift = x - 43 - 17 * Math.sin(z * 0.043) - 7 * Math.sin(z * 0.112)
  const left = x + 95 + 26 * Math.cos(z * 0.021) + 6 * Math.sin(z * 0.18)
  const ravine = z + 46 + 13 * Math.cos(x * 0.036) + 3 * Math.sin(x * 0.118)
  const dist = Math.max(
    Math.min(Math.abs(rift), Math.abs(left), Math.abs(ravine)),
    16 - Math.hypot(x - 168, z + 55),
  )
  return dist - 2.35 + fb(x * 0.139, z * 0.139) * 3.2 + fb(x * 0.37, z * 0.37) * 1.4
}
export function height(x, z) {
  const d = road(x, z)
  const ridge = (cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2))
  const basin = Math.hypot(x, z)
  const noise =
    fb(x * 0.014, z * 0.014) * 19 +
    fb(x * 0.043, z * 0.043) * 6 +
    fb(x * 0.084, z * 0.084) * 1.4 +
    fb(x * 0.25, z * 0.25) * 0.51
  const plateau =
    21 * ridge(-7, 154, 68, 61) +
    43 * ridge(23, -174, 62, 58) +
    18 * ridge(181, -60, 70, 69) +
    13 * ridge(-182, -99, 72, 65)
  const shoulders =
    34 * ridge(-93, 99, 34, 52) +
    20 * ridge(92, 100, 34, 46) +
    25 * ridge(-128, -27, 48, 40) +
    34 * ridge(109, -165, 42, 83)
  const slope = clamp((basin - 215) / 115)
  let y =
    plateau +
    shoulders +
    0.8 * noise * smooth(clamp(d / 18)) +
    0.14 * noise +
    slope * (19 + fb(x * 0.018, z * 0.018) * 21 + fb(x * 0.055, z * 0.055) * 9)
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i],
      ds = (x - s.x) ** 2 + (z - s.z) ** 2
    const radius = [39, 58, 64, 104][i]
    if (ds < radius * radius)
      y += ([1, 12, 17, 41][i] - y) * smooth(clamp((radius - Math.sqrt(ds)) / (radius - 16)))
  }
  return y - 0.98 * smooth(clamp(1 - fault(x, z) * 0.33))
}
