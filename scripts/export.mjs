// Export the same articulated meshes used in the game. Rigid plates are parented
// to animated joints. The live cape simulation stays in the game engine.
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const executablePath =
  process.env.CHROME_PATH ||
  ['/usr/bin/chromium', '/usr/bin/google-chrome', chromium.executablePath()].find((path) =>
    existsSync(path),
  )
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  const result = await page.evaluate(async () => {
    const { createDoom } = await import('/src/doom.js')
    const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack, Box3, Vector3 } =
      await import('/node_modules/three/build/three.module.js')
    const hero = await createDoom()
    const joints = []
    let n = 0,
      triangles = 0
    hero.root.traverse((o) => {
      if (o.isGroup) {
        o.name = 'Joint_' + joints.length
        joints.push(o)
      } else {
        o.name = 'Plate_' + ++n
        triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
      }
    })
    const names = [
      'Doctor_Doom',
      'Body',
      'Pelvis',
      'Chest',
      'Head',
      'Right_upper_arm',
      'Right_forearm',
      'Right_hand',
      'Left_upper_arm',
      'Left_forearm',
      'Left_hand',
      'Right_thigh',
      'Right_shin',
      'Right_foot',
      'Left_thigh',
      'Left_shin',
      'Left_foot',
    ]
    joints.forEach((j, i) => (j.name = names[i] ?? j.name))
    function clip(name, pose, length) {
      const times = [],
        rot = joints.map(() => []),
        pos = joints.map(() => [])
      for (let i = 0; i <= 48; i++) {
        const u = i / 48
        times.push(u * length)
        pose(u, i)
        joints.forEach((j, k) => {
          rot[k].push(...j.quaternion.toArray())
          pos[k].push(...j.position.toArray())
        })
      }
      const tracks = []
      for (let j = 2; j < joints.length; j++) {
        tracks.push(new QuaternionKeyframeTrack(joints[j].name + '.quaternion', times, rot[j]))
        if (j === 2) tracks.push(new VectorKeyframeTrack('Pelvis.position', times, pos[j]))
      }
      return new AnimationClip(name, length, tracks)
    }
    const idle = clip('Idle', (u) => hero.update(0, u * Math.PI, false, false, 0, false), Math.PI)
    const cast = clip(
      'Gauntlet Arc',
      (u) => hero.update(0, u, false, false, Math.sin(Math.PI * u) ** 0.6, false),
      1,
    )
    const fly = clip('Hover', (u) => hero.update(0, u * Math.PI, false, true, 0, false), Math.PI)
    const stride = (Math.PI * 2) / 10
    for (let i = 0; i < 6; i++) hero.update(0.2, i, true, false, 0, false)
    const run = clip(
      'Stride',
      (u, i) => hero.update(i ? stride / 48 : 0, u * Math.PI, true, false, 0, false),
      stride,
    )
    hero.update(1, 0, false, false, 0, false)
    const glb = await new GLTFExporter().parseAsync(hero.root, {
      binary: true,
      animations: [idle, cast, fly, run],
    })
    const loaded = await new GLTFLoader().parseAsync(glb, '')
    const dims = new Box3().setFromObject(loaded.scene).getSize(new Vector3())
    if (loaded.animations.length !== 4 || dims.y < 1.8 || dims.y > 2.2)
      throw Error('GLB validation failure')
    const data = await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result.split(',')[1])
      reader.readAsDataURL(new Blob([glb]))
    })
    return { data, triangles, dimensions: dims.toArray(), clips: loaded.animations.map((c) => c.name) }
  })
  const { data, ...meta } = result
  console.log(meta)
  mkdirSync('downloads', { recursive: true })
  writeFileSync('downloads/Doctor-Doom.glb', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
  await server.close()
}
