import * as T from 'three'
import { height, fault, seedRandom, fb } from './terrain'
// Billboards share one noise field, with independent drift and a hot lower layer.
export function addStorm(scene, time, glow) {
  const rand = seedRandom(932),
    motes = [],
    coals = []
  const pixels = new Uint8Array(256 * 256)
  for (let i = 0; i < pixels.length; i++) {
    const x = (i % 256) / 256,
      y = (i >> 8) / 256
    let n = 0
    for (let f = 8; f <= 128; f *= 2) {
      const F = (a, b) => fb(a * f, b * f)
      n +=
        ((1 - x) * ((1 - y) * F(x, y) + y * F(x, y - 1)) +
          x * ((1 - y) * F(x - 1, y) + y * F(x - 1, y - 1))) *
        Math.pow(8 / f, 0.84)
    }
    pixels[i] = T.MathUtils.clamp((0.48 + n * 1.3) * 255, 0, 255)
  }
  const field = new T.DataTexture(pixels, 256, 256, T.RedFormat)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.magFilter = field.minFilter = T.LinearFilter
  field.needsUpdate = true
  function plume(x, z, h) {
    // Keep tall walls of flame clear of the seal platforms and the climb to the throne.
    if (
      Math.hypot(x + 172, z + 92) < 22 ||
      Math.hypot(x - 168, z + 55) < 19 ||
      Math.hypot(x - 20, z + 151) < 19
    )
      return
    if (z < -65 && z > -135 && Math.abs(x - 16) < 10) return
    const y = height(x, z)
    motes.push([x, y - 0.6, z, h])
    coals.push([x, y + 0.9, z, h * 0.52])
  }
  for (let i = 0; i < 850; i++) {
    let x = rand() * 520 - 260,
      z = rand() * 510 - 255
    if (fault(x, z) < 1.6) plume(x, z, 4 + rand() * 16)
  }
  for (const [x, z, h] of [
    [-22, 39, 14],
    [16, 46, 18],
    [-45, 86, 11],
    [34, 89, 11],
    [32, 117, 14],
    [-38, -108, 39],
    [37, -123, 33],
    [66, -119, 28],
    [-18, 154, 13],
    [6, 166, 12],
    [18, 110, 8],
    [-10, 107, 5],
    [-9, 111, 4],
    [9, 119, 5],
    [-6, 122, 2.8],
  ])
    plume(x, z, h)
  for (let i = 0; i < 84; i++) {
    const a = 6.28 * rand(),
      r = 80 + rand() * 208
    plume(r * Math.sin(a), r * Math.cos(a), 7 + rand() * 21)
  }
  const material = new T.ShaderMaterial({
    uniforms: { field: { value: field }, clock: time },
    transparent: true,
    depthWrite: false,
    vertexShader: `
   varying vec2 st; varying float strength; varying float shift;
   void main(){
     vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     float w=length(instanceMatrix[0].xyz);
     float h=length(instanceMatrix[1].xyz);
     strength=smoothstep(0.,3.,-center.z)*(1.-smoothstep(105.,350.,-center.z));
     st=uv;shift=fract(instanceMatrix[3].x*.217);
     center.xy+=vec2(position.x*w,uv.y*h);
     gl_Position=projectionMatrix*center;
   }`,
    fragmentShader: `
   varying vec2 st; varying float strength; varying float shift;
   uniform sampler2D field; uniform float clock;
   void main(){
     float v=st.y;
     vec2 uv=vec2(st.x*.73+.09*sin(v*6.+shift+clock*.4),v*.94-clock*.052)+shift;
     float n=texture2D(field,uv).r;
     float k=texture2D(field,uv*1.91-vec2(0.,clock*.12)).r;
     float spread=abs(st.x-.45-v*.18)*2.;
     float alpha=1.-smoothstep(.08,.95,spread+v*.54);
     alpha*=smoothstep(.03,.65,n*.56+k*.44)*(1.-smoothstep(.48,1.,v));
     float heat=1.-smoothstep(.0,.31,v+.28*spread-n*.135);
     float flame=smoothstep(.49,.84,k+n*.23)*heat;
     vec3 smoke=mix(vec3(.03,.022,.026),vec3(.13,.107,.11),n);
     vec3 col=mix(smoke,vec3(1.,.076,.005),heat*heat);
     float core=smoothstep(.32,.77,k*n);
     col+=vec3(1.5,.37,.023)*flame*(.25+core*1.4);
     alpha*=mix(.65,1.,smoothstep(.09,.54,k*n));
     alpha*=smoothstep(0.,.038,st.y);
     gl_FragColor=vec4(col,strength*alpha*(.72+.48*heat));
     #include <colorspace_fragment>
   }`,
  })
  function batch(list, mat) {
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, list.length)
    const node = new T.Object3D()
    list.forEach(([x, y, z, size], i) => {
      node.position.set(x, y, z)
      node.scale.set(size, size * 1.55, 1)
      node.updateMatrix()
      mesh.setMatrixAt(i, node.matrix)
    })
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  batch(motes, material)
  const halos = new T.ShaderMaterial({
    uniforms: { glow: { value: glow }, clock: time },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: material.vertexShader.replace('uv.y*h', 'position.y*h*.54'),
    fragmentShader: `
   uniform sampler2D glow;uniform float clock;
   varying vec2 st;varying float strength;varying float shift;
   void main(){
     gl_FragColor=vec4(1.,.13,.016,texture2D(glow,st).a*strength*(.54+.11*sin(8.*clock+shift*18.)));
   }`,
  })
  batch(coals, halos)
  ravens(scene, time, rand)
}

// An articulated wing on each side of a narrow body. The leading edge turns
// first, then each pinion flexes as the flock banks on the updraft.
function ravens(scene, time, rand) {
  const verts = []
  const face = (a, b, c) => verts.push(...a, ...b, ...c)
  for (const s of [-1, 1]) {
    const root = [0, 0, 0.16],
      elbow = [s * 0.37, 0.052, 0.2],
      tip = [s * 0.81, 0, -0.014]
    face([0, 0, 0.38], [s * 0.08, 0.09, 0.04], [0, 0, -0.44])
    face([0, 0, 0.38], [s * 0.08, 0.09, 0.04], [s * 0.08, -0.035, 0])
    face([0, 0, -0.1], [0, 0, -0.46], [s * 0.14, 0, -0.44])
    face(root, elbow, [0, 0, -0.2])
    face(elbow, [s * 0.43, 0, -0.126], [0, 0, -0.2])
    face(elbow, tip, [s * 0.43, 0, -0.126])
    for (let i = 0; i < 6; i++) {
      const x = 0.34 + i * 0.066
      face(
        [s * x, 0.01, 0.064],
        [s * (x + 0.124), 0.01, 0.054],
        [s * (x + 0.233), -0.021, -0.24 + i * 0.028],
      )
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  const mat = new T.MeshBasicMaterial({ color: 0x171618, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.vertexShader =
      'uniform float clock;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float id=float(gl_InstanceID);
     float a=clock*(.16+.054*fract(id*.633))+id*.095;
     float beat=clock*(11.+3.*fract(id*.71))+id*15.;
     float flap=smoothstep(-.52,.33,sin(a*5.+id));
     float u=abs(position.x);
     float pull=sin(beat-u*1.52)*flap;
     transformed.y+=.68*u*pull+.125*u;
     transformed.x*=1.-.25*abs(pull);
     transformed.y+=transformed.x*.3*sin(a*2.+id);
     float r=29.+13.*sin(id*5.2);
     transformed.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*(transformed.xz+vec2(r,0.));
     transformed.y+=sin(a*3.+id)*3.5;
   `,
      )
  }
  const flock = new T.InstancedMesh(geo, mat, 43),
    bird = new T.Object3D()
  for (let i = 0; i < 43; i++) {
    const [x, y, z] =
      i < 16 ? [-15, 38, 37] : i < 26 ? [25, 89, -175] : i < 34 ? [-164, 45, -88] : [159, 49, -70]
    bird.position.set(x + rand() * 8, y + rand() * 6, z + rand() * 9)
    bird.updateMatrix()
    flock.setMatrixAt(i, bird.matrix)
  }
  flock.frustumCulled = false
  scene.add(flock)
}
