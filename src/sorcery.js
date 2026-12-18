import * as T from 'three'

// Raised concentric engravings share a mask between the gauntlet, aegis and impact.
export function sigilTexture() {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 512
  const c = sheet.getContext('2d')
  c.translate(256, 256)
  c.strokeStyle = c.fillStyle = 'white'
  for (const r of [117, 134, 163, 192, 202, 233, 240]) {
    c.lineWidth = r === 202 ? 5 : 2
    c.beginPath()
    c.arc(0, 0, r, 0, 2 * Math.PI)
    c.stroke()
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24)
    c.fillRect(-1, 204, 2, i % 3 === 0 ? 25 : 7)
    if (i % 2 === 0) {
      c.lineWidth = 3
      c.stroke(new Path2D('M0 140 L11 167 L0 184 L-11 167Z M-13 148 L0 159 L13 148'))
    }
    if (i % 8 === 0) c.stroke(new Path2D('M0 250 L64 42 L0 101 L-64 42Z'))
  }
  const t = new T.CanvasTexture(sheet)
  t.anisotropy = 4
  return t
}

export function aegis(root) {
  const clock = { value: 0 },
    energy = { value: 0 }
  const force = new T.ShaderMaterial({
    uniforms: { clock, energy },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
   varying vec3 n,v,p;
   void main(){
    vec4 a=modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;v=-a.xyz;p=position;
    gl_Position=projectionMatrix*a;
   }`,
    fragmentShader: `
   uniform float clock,energy;
   varying vec3 n,v,p;
   void main(){
    float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);
    float y=p.y+.08*sin(p.x*4.+clock*2.);
    float scan=pow(.5+.5*sin(y*13.-clock*4.),14.);
    float wave=pow(.5+.5*sin(21.*p.y+sin(p.x*12.+clock)+sin(13.*p.z-clock)),7.);
    vec3 glow=mix(vec3(.012,.77,.37),vec3(.54,1.55,1.12),rim);
    gl_FragColor=vec4(glow,energy*(.018+rim*(.71+.35*wave)+.038*scan));
    #include <colorspace_fragment>
   }`,
  })
  const field = new T.Mesh(new T.SphereGeometry(1.55, 64, 40), force)
  root.add(field)
  return (t, remaining) => {
    root.visible = remaining > 0
    clock.value = t
    energy.value = Math.min(1, remaining * 3)
    root.scale.setScalar(0.16 + 0.84 * (1 - Math.exp(-(4 - remaining) * 17)) + 0.012 * Math.sin(t * 7))
  }
}
