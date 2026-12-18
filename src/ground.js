import * as T from 'three'
import { clamp, fb, road, height, fault } from './terrain'

// Surface material blend, heat and dampness are separate continuous fields.
// The normal and roughness maps use the same blend as the albedo.
export function makeGround(scene, maps, time) {
  const geom = new T.PlaneGeometry(860, 860, 430, 430)
  geom.rotateX(-Math.PI / 2)
  const { position: p, uv } = geom.attributes,
    fields = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      f = fault(x, z)
    p.setY(i, height(x, z))
    uv.setXY(i, x / 3.4, -z / 3.4)
    const wet = clamp(0.46 + fb(0.12 * x, 0.12 * z) * 1.38 + fb(0.4 * x, 0.4 * z) * 0.69)
    fields.push(
      road(x, z) + fb(x * 0.22, z * 0.22) * 1.8,
      clamp(1.05 - f * 0.129),
      wet,
      0.66 + fb(x * 0.02, z * 0.02) * 0.74 + fb(x * 0.07, z * 0.07) * 0.44,
    )
  }
  geom.setAttribute('field', new T.Float32BufferAttribute(fields, 4))
  geom.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ map: maps.road, normalMap: maps.roadN, roughness: 0.8 })
  mat.onBeforeCompile = (s) => {
    for (const k of ['ash', 'ashN', 'ashR', 'roadR']) s.uniforms[k] = { value: maps[k] }
    s.uniforms.clock = time
    s.vertexShader =
      'attribute vec4 field;varying vec4 vField;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvField=field;')
    s.fragmentShader =
      `uniform sampler2D ash,ashN,ashR,roadR;uniform float clock;varying vec4 vField;\n` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec2 q=vMapUv;
    vec2 dirtUV=mat2(.815,.58,-.58,.815)*q*.87;
    vec3 mixRock=texture2D(ash,dirtUV).rgb;
    float grains=texture2D(ash,q*.213).r;
    float track=1.-smoothstep(1.35,3.1,vField.x+clamp(grains*3.,0.,1.)+mixRock.r);
    float wet=smoothstep(.43,.84,vField.z+.19*grains);
    vec3 arm=mix(texture2D(ashR,dirtUV).rgb,texture2D(roadR,q).rgb,track);
    vec3 stone=mix(mixRock,texture2D(map,q).rgb,track);
    stone=mix(stone,vec3(dot(stone,vec3(.26,.62,.12))),.58);
    diffuseColor.rgb=stone*(.65+.48*grains)*vField.w*(.42+.58*arm.r)*(1.-wet*.54);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    float roughnessFactor=mix(.58+arm.g*.29,.13+arm.g*.15,wet);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    vec3 mN=mix(texture2D(ashN,dirtUV).xyz,texture2D(normalMap,q).xyz,track)*2.-1.;
    mN.xy*=1.26-.58*wet;
    normal=normalize(tbn*mN);
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    if(vField.y>0.){
      float crust=texture2D(ash,q*.77+vec2(.009*clock,-.014*clock)).g;
      float molten=vField.y+crust*.62+grains*.55;
      vec3 glow=mix(vec3(1.75,.041,.002),vec3(3.6,1.32,.15),smoothstep(1.08,1.44,molten));
      outgoingLight+=vec3(.42,.037,.001)*pow(vField.y,3.);
      outgoingLight=mix(outgoingLight,glow,smoothstep(.88,1.14,molten));
    }
    #include <opaque_fragment>`,
        )
  }
  const mesh = new T.Mesh(geom, mat)
  mesh.receiveShadow = true
  scene.add(mesh)
  function surface(x, z) {
    const gx = (x + 430) / 2,
      gz = (z + 430) / 2,
      ix = Math.floor(gx),
      iz = Math.floor(gz)
    const u = gx - ix,
      v = gz - iz,
      j = iz * 431 + ix
    return u + v < 1
      ? p.getY(j) * (1 - u - v) + p.getY(j + 1) * u + p.getY(j + 431) * v
      : p.getY(j + 432) * (u + v - 1) + p.getY(j + 431) * (1 - u) + p.getY(j + 1) * (1 - v)
  }
  return surface
}
