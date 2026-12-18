import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createDoom } from './doom'

export async function readCharacter(file) {
  if (!file || file.size > 96 * 1024 * 1024) throw Error('Choose a GLB smaller than 96 MB.')
  const bytes = await file.arrayBuffer()
  const view = new DataView(bytes)
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2)
    throw Error('Choose a binary glTF 2.0 file (.glb).')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))))
  for (const data of [...(json.buffers || []), ...(json.images || [])]) {
    if (data.uri && !data.uri.startsWith('data:'))
      throw Error('Embed the textures and buffers in one GLB.')
  }
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => {
    if (!/^(blob:|data:)/.test(url)) throw Error('External files are disabled.')
    return url
  })
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(bytes, '')
  const body = gltf.scene,
    root = new T.Group(),
    pivot = new T.Group()
  root.add(pivot)
  pivot.add(body)
  let hand = null,
    count = 0
  const feet = []
  body.traverse((o) => {
    if (o.isLight || o.isCamera) o.visible = false
    if (o.isMesh) {
      count++
      o.castShadow = true
      o.receiveShadow = true
    }
    const name = o.name.replace(/[^a-z]/gi, '').toLowerCase()
    if (/righthand$|handr$/.test(name)) hand = o
    if (/rightfoot$|footr$/.test(name)) feet[0] = o
    if (/leftfoot$|footl$/.test(name)) feet[1] = o
  })
  const box = new T.Box3().setFromObject(body, true)
  const size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3())
  if (!count || !(size.y > 0) || !Number.isFinite(size.length()))
    throw Error('The model contains no visible mesh.')
  const scale = 2.02 / size.y
  pivot.scale.setScalar(scale)
  pivot.position.set(-center.x, -box.min.y, -center.z).multiplyScalar(scale)
  if (!hand) {
    hand = new T.Group()
    hand.position.set(-0.38, 1.11, 0.27)
    root.add(hand)
  }
  const mixer = new T.AnimationMixer(body)
  const clips = gltf.animations
  const match = (re) => clips.find((c) => re.test(c.name))
  const idle = match(/idle|stand|breath/i)
  const walk = match(/walk|stride/i),
    run = match(/run|sprint|jog/i)
  const flyClip = match(/fly|hover|float|flight/i)
  const castClip = match(/cast|spell|attack|gauntlet|shoot/i)
  let active
  function update(dt, t, moving, fly, cast, boost, motion) {
    const motionClip = fly ? flyClip : moving ? (boost ? run || walk : walk || run) : idle
    const clip = (cast > 0.3 && castClip) || motionClip || idle || (clips.length === 1 ? clips[0] : null)
    const next = clip ? mixer.clipAction(clip) : null
    if (next !== active) {
      active?.fadeOut(0.14)
      next?.reset().fadeIn(0.14).play()
      active = next
    }
    if (active)
      active.timeScale = clip === castClip ? Math.max(1, clip.duration / 0.48) : boost && !fly ? 1.24 : 1
    mixer.update(dt)
    // Static figures keep their supplied pose and levitate while traversing.
    root.position.y =
      (!motionClip && moving && !fly ? 0.12 + 0.044 * Math.sin(t * 4) : 0) - motion.fall * 0.1
    root.rotation.set(0.28 * motion.air * motion.travel - 0.085 * cast, 0, -motion.bank * 0.35)
  }
  function dispose() {
    mixer.stopAllAction()
    mixer.uncacheRoot(body)
    const assets = new Set()
    body.traverse((o) => {
      if (!o.isMesh) return
      assets.add(o.geometry)
      for (const m of [o.material].flat()) {
        assets.add(m)
        for (const tex of Object.values(m)) if (tex?.isTexture) assets.add(tex)
      }
    })
    for (const a of assets) {
      a.dispose()
      a.image?.close?.()
    }
  }
  return { name: file.name, root, hand, feet, update, dispose, clips: clips.map((c) => c.name) }
}

// The gameplay root stays attached to the camera, ward and collision system
// when a character changes at the menu or during a pause.
export async function createAvatar() {
  const base = await createDoom(),
    root = new T.Group()
  let current = base
  root.add(base.root)
  return {
    root,
    get hand() {
      return current.hand
    },
    get feet() {
      return current.feet
    },
    get custom() {
      return current !== base
    },
    update(...args) {
      current.update(...args)
    },
    equip(avatar) {
      root.remove(current.root)
      current = avatar || base
      root.add(current.root)
    },
  }
}
