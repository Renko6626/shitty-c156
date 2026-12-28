import * as T from 'three'

// 周期噪声叠加不同尺度的斑驳、砂粒和擦痕。颜色和凹凸复用同一高度场。
function patina() {
  const size = 512
  const data = new Uint8Array(size * size * 4)
  let seed = 156
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = Float32Array.from({ length: size * size }, random)
  const sample = (x, y) => noise[(x & 511) + ((y & 511) << 9)]
  function octave(x, y, k) {
    const u = Math.floor(x / k),
      v = Math.floor(y / k)
    const a = x / k - u,
      b = y / k - v,
      i = u * k,
      j = v * k
    return (
      (sample(i, j) * (1 - a) + sample(i + k, j) * a) * (1 - b) +
      (sample(i, j + k) * (1 - a) + sample(i + k, j + k) * a) * b
    )
  }
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      y = Math.floor(i / size)
    const grit = octave(x, y, 64) * 0.38 + octave(x, y, 16) * 0.26 + octave(x, y, 4) * 0.16 + noise[i] * 0.2
    const v = Math.min(255, 102 + grit * 214 + (noise[i] < 0.023 ? -48 : 0))
    data.set([v, v, v, 255], 4 * i)
  }
  for (let i = 0; i < 520; i++) {
    const x = Math.floor(random() * size),
      y = Math.floor(random() * size)
    const slope = random() - 0.5,
      l = random() ** 4 * 35 + 2
    for (let j = 0; j < l; j++) {
      const index = ((x + j) % size) + ((y + Math.round(slope * j) + size) % size) * size
      for (let c = 0; c < 3; c++) data[index * 4 + c] *= 0.73
    }
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function bunkerMaterial() {
  const map = patina()
  const material = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.003,
    roughness: 0.76,
    metalness: 0.12,
  })
  // 按实例的真实米制尺寸投影，长墙和小家具的颗粒密度保持一致。
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vSurface;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      vec3 size = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 dims = abs(normal.y)>.6 ? size.xz : abs(normal.x)>.6 ? size.zy : size.xy;
      vec2 offset = instanceMatrix[3].xz + instanceMatrix[3].y;
      vMapUv = (uv*dims + offset) * .68;
      vBumpMapUv = vMapUv;
      vSurface = vec3( min(uv,1.-uv)*dims, (instanceMatrix*vec4(position,1.)).y );
    `,
      )
    shader.fragmentShader =
      'varying vec3 vSurface;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float grain = texture2D(map,vMapUv).r;
      float wear = smoothstep(.65,.97,grain)*(1.-smoothstep(0.,.018,min(vSurface.x,vSurface.y)));
      diffuseColor.rgb *= .65+.63*grain;
      diffuseColor.rgb += vec3(.16,.136,.098)*wear;
      diffuseColor.rgb *= .48+.52*smoothstep(.0,.43,vSurface.z+grain*.09);
      diffuseColor.rgb *= 1.-.39*smoothstep(2.43,3.06,vSurface.z);
    `,
      )
  }
  return material
}
