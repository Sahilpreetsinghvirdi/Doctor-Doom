import * as T from 'three'

// Linear HDR scene followed by a downsampled glow pass. Depth is kept separate
// so shafts stop at architecture and only the ground catches valley mist.
const vert = `
varying vec2 st;
void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`
function screen(fs, uniforms) {
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: vert,
      fragmentShader: fs,
    }),
  )
  quad.frustumCulled = false
  return quad
}
const glowShader = `
varying vec2 st;
uniform sampler2D beauty;
uniform vec2 pixel;
void main(){
 vec3 sum=vec3(0);
 for(int i=0;i<4;i++){
  vec2 stepUV=(vec2(float(i%2),float(i/2))-.5)*pixel*2.;
  vec3 col=texture2D(beauty,st+stepUV).rgb;
  sum+=col*smoothstep(.41,1.33,max(max(col.r,col.g),col.b));
 }
 gl_FragColor=vec4(sum*.25,1.);
}`
const finishShader = `
varying vec2 st;
uniform sampler2D beauty,depth,light;
uniform vec2 pixel;
uniform vec3 solar;
uniform vec4 horizon;
uniform float burst;
float zAt(vec2 uv){
 float d=texture2D(depth,uv).r;
 return 58.8/(840.-d*839.93);
}
float noise(vec2 x){ return fract(52.982*fract(dot(x,vec2(.06711,.00584)))); }
vec3 grade(vec3 x){
 x=max(x,vec3(0.));
 x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
 float y=dot(x,vec3(.21,.72,.07));
 return mix(vec3(y),x,.88)*mix(vec3(.84,.972,1.135),vec3(1.05,1.004,.928),smoothstep(.055,.69,y));
}
void main(){
 vec3 c=texture2D(beauty,st).rgb;
 float z=zAt(st);
 float n=noise(gl_FragCoord.xy);
 float occ=0.;
 vec3 blur=vec3(0.);
 float scatter=0.;
 vec2 ray=solar.xy-st;
 float sky=step(520.,z);
 // A ring at two radii gives contact shadows without a black edge at the sky.
 for(int i=0;i<12;i++){
   float f=(float(i)+.35+n*.6)/12.;
   float a=f*30.;
   vec2 dir=vec2(sin(a),cos(a));
   float r=clamp(225./z,3.,26.)*(.25+.75*f);
   float delta=z-zAt(st+dir*pixel*r);
   occ+=smoothstep(.015,.11,delta)*(1.-smoothstep(.19,1.8,delta));
   blur+=texture2D(light,st+dir*pixel*(2.+f*f*36.)).rgb*(1.3-f);
   vec2 uv=st+ray*f*.94;
   scatter+=smoothstep(250.,620.,zAt(uv))*(1.-f);
 }
 float edge=length((st-.5)*vec2(.9,1.));
 vec2 aspect=vec2(pixel.y/pixel.x,1.);
 float focus=length(ray*aspect);
 float suns=solar.z*exp(-3.3*focus);
 c*=1.-min(.58,occ*.076);
 float altitude=horizon.x+z*dot(vec3(st*2.-1.,1.),horizon.yzw);
 float mist=(1.-exp(-.006*z))*exp(-max(altitude,0.)*.038)*(1.-sky);
 vec3 haze=mix(vec3(.215,.278,.335),vec3(.65,.47,.29),suns);
 c=mix(c,haze,mist*.76);
 c+=vec3(1.,.66,.31)*suns*(.38*scatter/6.+.046)*smoothstep(3.,15.,z);
 c+=blur*.034;
 c+=burst*vec3(.035,.4,.19)*(edge*edge);
 c=grade(c*1.14);
 c*=1.-.32*smoothstep(.32,.76,edge);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(n-.5)*.012;
}`
export function makeCinema(renderer, scene, camera, prefs) {
  const active = renderer.extensions.has('EXT_color_buffer_float')
  const src = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const blur = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const pixel = new T.Vector2(),
    solar = new T.Vector3(),
    horizon = new T.Vector4()
  const vars = {
    beauty: { value: src.texture },
    pixel: { value: pixel },
    light: { value: blur.texture },
    depth: { value: src.depthTexture },
    solar: { value: solar },
    horizon: { value: horizon },
    burst: { value: 0 },
  }
  const threshold = screen(glowShader, vars),
    finish = screen(finishShader, vars)
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const ray = new T.Vector3(-0.274, 0.178, -1).normalize()
  const d = new T.Vector3()
  function paint(state) {
    if (!active || prefs.quality === 'Low') {
      renderer.render(scene, camera)
      return
    }
    const { width: w, height: h } = renderer.domElement
    const samples = prefs.quality === 'High' ? Math.min(4, renderer.capabilities.maxSamples) : 0
    if (src.samples !== samples) {
      src.dispose()
      src.samples = samples
    }
    src.setSize(w, h)
    blur.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    pixel.set(1 / w, 1 / h)
    const mat = camera.matrixWorld.elements,
      cone = Math.tan(T.MathUtils.degToRad(camera.fov * 0.5))
    horizon.set(camera.position.y, mat[1] * cone * camera.aspect, mat[5] * cone, -mat[9])
    const dot = ray.dot(camera.getWorldDirection(d))
    d.copy(camera.position).addScaledVector(ray, 300).project(camera)
    solar.set(
      dot > 0 ? 0.5 + 0.5 * d.x : 0,
      dot > 0 ? 0.5 + 0.5 * d.y : 0,
      T.MathUtils.smoothstep(dot, 0.66, 0.92),
    )
    vars.burst.value = state.shake
    renderer.setRenderTarget(src)
    renderer.render(scene, camera)
    renderer.setRenderTarget(blur)
    renderer.render(threshold, flat)
    renderer.setRenderTarget(null)
    renderer.render(finish, flat)
  }
  return paint
}
