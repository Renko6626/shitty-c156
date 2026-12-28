import * as T from 'three'

// 共用一小块可平铺体噪声。在短链未弯曲时的坐标系采样，整周和两端都没有 UV 接缝。
function grainVolume() {
  const size = 32
  const data = new Uint8Array(size ** 3 * 4)
  let seed = 156
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647
    data[i] = seed & 255
  }
  const texture = new T.Data3DTexture(data, size, size, size)
  texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const detail = `
  vec3 p = vGrain;
  vec4 clump = texture(grains, p * .83);
  p += (clump.gba - .5) * .014;
  vec4 fold = texture(grains, p * 2.3);
  p += (fold.gba - .5) * .003;
  vec4 grain = texture(grains, p * 6.7);
  vec4 fine = texture(grains, p * 17.0);
  float ridge = abs(clump.r + .34 * (fold.r - .5) + .11 * (grain.r - .5) - .48);
  float crease = (1.0 - smoothstep(.008,.072,ridge)) * smoothstep(.3,.65,clump.b);
  crease *= 1.0 + vFinish.y * 1.35;
  float pore = smoothstep(.67,.9,grain.g + .16 * (fine.r-.5));
  float fleck = smoothstep(.71,.91,grain.a + .18 * (fine.g-.5));
  float dampness = smoothstep(.37,.70, .59*clump.g + .41*fold.b);
  dampness *= .19 + vFinish.x * 1.18;
  float tone = .95 + .65*(clump.r-.5) + .38*(fold.r-.5) + .43*(grain.r-.5)
               + .36*(fine.r-.5) - .39*crease - .45*pore;
  diffuseColor.rgb *= max(.19,tone) * mix(vec3(.89,.80,.73),vec3(1.12,1.28,1.19),clump.a);
  diffuseColor.rgb += vec3(.12,.066,.015)*fleck;
  float relief = .008 * clump.r + .003 * fold.r + .0013 * grain.r + .00043 * fine.r
                 - .00155 * crease - .001 * pore + .0006 * fleck;
`

// 用以米为单位的高度扰动光照法线，微小颗粒在远处会随 mipmap 淡出。
const reliefNormal = `
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 u = cross(dy, normal), v = cross(normal, dx);
  float det = dot(dx, u);
  vec3 slope = dFdx(relief)*u + dFdy(relief)*v;
  normal = normalize(normal - sign(det) * slope / max(abs(det), 1e-10));
`

export function createWasteMaterial() {
  const grains = grainVolume()
  const material = new T.MeshStandardMaterial({ color: 0x61391e, roughness: 0.83, vertexColors: true })
  material.addEventListener('dispose', () => grains.dispose())
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grains = { value: grains }
    shader.vertexShader =
      'attribute vec3 grainCoord; attribute vec2 finish; varying vec2 vFinish; varying vec3 vGrain;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        vGrain = grainCoord;
        vFinish = finish;
        vColor.rgb *= mix(.48, 1.0, smoothstep(-.75, .35, normal.y));
      `,
      )
    shader.fragmentShader =
      'uniform highp sampler3D grains; varying vec2 vFinish; varying vec3 vGrain;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + detail)
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor - .52*dampness + .18*(fine.b-.5),.31,.95);
        `,
        )
        .replace('#include <normal_fragment_maps>', reliefNormal)
  }
  return material
}
