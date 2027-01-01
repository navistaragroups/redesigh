import * as THREE from "three";

export const REVEAL_UNIFORMS = {
  uRevC: { value: new THREE.Vector3(0.3, 0.8, 1.2) },
  uRevR: { value: -1 },
};

export const WIRE_UNIFORMS = {
  px: { value: 2 / 900 },
  min: { value: 1.3 },
  fade: { value: 0.7 },
};

const GLSL_NOISE = `
  float kHash(vec3 p){
    p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.23));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float kNoise(vec3 x){
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(kHash(i), kHash(i + vec3(1,0,0)), f.x),
          mix(kHash(i + vec3(0,1,0)), kHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(kHash(i + vec3(0,0,1)), kHash(i + vec3(1,0,1)), f.x),
          mix(kHash(i + vec3(0,1,1)), kHash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
`;

const GLSL_REVEAL = `
  uniform vec3 uRevC;
  uniform float uRevR;
  float kRevHash(vec3 p){
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float kReveal(vec3 wp){
    if (uRevR < 0.0) return 1.0e5;
    float away = distance(wp, uRevC);
    float cell = 0.06 * exp2(floor(2.0 * log2(1.0 + away / 6.0) + 0.5) * 0.5);
    float h = kRevHash(floor(wp / cell + 0.001));
    float d = uRevR - away - h * (0.08 + uRevR * 0.1);
    return d < 0.0 ? -d * 5.0 : d;
  }
  vec3 kRevealRim(float rv){
    if (uRevR < 0.0) return vec3(0.0);
    float w = 0.05 + uRevR * 0.05;
    return vec3(0.6, 0.34, 2.8) * exp(-rv / w) * (2.4 / (1.0 + uRevR * 0.09));
  }
`;

export function injectReveal<T extends THREE.Material>(mat: T): T {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, renderer) => {
    prevCompile?.call(mat, shader, renderer);
    shader.uniforms.uRevC = REVEAL_UNIFORMS.uRevC;
    shader.uniforms.uRevR = REVEAL_UNIFORMS.uRevR;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 wp4 = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp4 = instanceMatrix * wp4;
          #endif
          vWp = (modelMatrix * wp4).xyz;
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWp;\n${GLSL_REVEAL}`)
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nfloat kRv = kReveal(vWp);"
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight += kRevealRim(kRv);\n#include <opaque_fragment>"
      );
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) : ""}+rev`;
  return mat;
}

export function makeGrainyMaterial(
  mat: THREE.MeshStandardMaterial,
  grain = 1,
  scale = 1,
  brick = 0
): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBrick = { value: brick };
    shader.uniforms.uGrain = { value: grain };
    shader.uniforms.uGrainScale = { value: scale };
    shader.uniforms.uRevC = REVEAL_UNIFORMS.uRevC;
    shader.uniforms.uRevR = REVEAL_UNIFORMS.uRevR;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 wp4 = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp4 = instanceMatrix * wp4;
          #endif
          vWp = (modelMatrix * wp4).xyz;
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vWp;\nuniform float uGrain, uGrainScale, uBrick;\n${GLSL_NOISE}\n${GLSL_REVEAL}`
      )
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nfloat kRv = kReveal(vWp);"
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 q = vWp * uGrainScale;
          float slow = kNoise(q * 1.7) * 0.6 + kNoise(q * 5.3) * 0.4;
          float fine = kNoise(q * 46.0);
          diffuseColor.rgb *= 1.0 + ((slow - 0.5) * 0.09 + (fine - 0.5) * 0.05) * uGrain;
          if (uBrick > 0.0) {
            vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp)));
            float bu = abs(fn.z) > abs(fn.x) ? vWp.x : vWp.z;
            vec2 bq = vec2(bu / 0.22, vWp.y / 0.072);
            vec2 bw = fwidth(bq) * 1.1;
            bq.x += mod(floor(bq.y), 2.0) * 0.5;
            if (abs(fn.y) < 0.6) {
              vec2 bf = abs(fract(bq) - 0.5);
              float mortar = max(
                smoothstep(0.5 - 0.035 - bw.x, 0.5 - 0.035 + bw.x, bf.x),
                smoothstep(0.5 - 0.085 - bw.y, 0.5 - 0.085 + bw.y, bf.y)
              );
              float far = 1.0 - smoothstep(0.18, 0.5, max(bw.x, bw.y));
              float tone = kHash(vec3(floor(bq), 3.0));
              diffuseColor.rgb *= 1.0 + ((tone - 0.5) * 0.07 + mortar * 0.07) * far * uBrick;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * vec3(1.02, 0.98, 1.0), mortar * 0.22 * far * uBrick);
            }
          }
        }`
      )
      .replace(
        "#include <opaque_fragment>",
        "outgoingLight += kRevealRim(kRv);\n#include <opaque_fragment>"
      );
  };
  mat.customProgramCacheKey = () => `grainy${brick > 0 ? "-brick" : ""}+rev`;
  return mat;
}

export function makeLiquidPearlMaterial(): {
  mat: THREE.MeshPhysicalMaterial;
  uTime: { value: number };
} {
  const uTime = { value: 0 };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.07,
    metalness: 0,
    iridescence: 1,
    iridescenceIOR: 1.42,
    iridescenceThicknessRange: [160, 680],
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.3,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        ${GLSL_NOISE}
        float lqFbm(vec3 p){
          return kNoise(p) * 0.55 + kNoise(p * 2.13) * 0.3 + kNoise(p * 4.41) * 0.15;
        }
        vec3 lqDisp(vec3 n){
          float t = uTime * 0.2;
          float a = lqFbm(n * 1.05 + vec3(t, t * 0.7, -t * 0.9));
          float b = lqFbm(n * 1.9 - vec3(t * 1.2, 0.3, t));
          float c = lqFbm(n * 0.6 + vec3(-t * 0.5, t * 0.4, 2.0));
          return n * 0.270 * (1.0 + (a - 0.5) * 0.7 + (b - 0.5) * 0.16 + (c - 0.5) * 0.5);
        }`
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec3 lqN = normalize(position);
        vec3 lqT = normalize(cross(lqN, abs(lqN.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
        vec3 lqB = cross(lqN, lqT);
        vec3 lqP = lqDisp(lqN);
        vec3 objectNormal = normalize(cross(lqDisp(normalize(lqN + lqT * 0.06)) - lqP, lqDisp(normalize(lqN + lqB * 0.06)) - lqP));`
      )
      .replace("#include <begin_vertex>", "vec3 transformed = lqP;");
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `{
        float nv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        vec3 ir = 0.5 + 0.5 * cos(6.2831 * (nv * 1.5 + normal.y * 0.35 + vec3(0.0, 0.33, 0.67)) + 1.2);
        outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + ir * 0.7, pow(1.0 - nv, 1.2) * 0.9);
      }
      #include <opaque_fragment>`
    );
  };
  mat.customProgramCacheKey = () => "liquid-pearl";
  return { mat, uTime };
}

export function makeFoilMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `{
        float nv = min(abs(dot(normalize(vViewPosition), normal)), 1.0);
        float g = pow(1.0 - nv, 1.6);
        vec3 sp = 0.5 + 0.5 * cos(6.2831 * (nv * 2.6 + vMapUv.y * 1.2 + vMapUv.x * 0.7 + vec3(0.0, 0.33, 0.67)));
        float band = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin((vMapUv.x * 1.7 + vMapUv.y) * 11.0 + nv * 16.0));
        outgoingLight += sp * g * (0.55 + band * 0.95);
      }
      #include <opaque_fragment>`
    );
  };
  mat.customProgramCacheKey = () => "foil";
  return injectReveal(mat);
}

export function makeRisoMaterial(size: [number, number]): {
  mat: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uSize: { value: THREE.Vector2 };
    uPtr: { value: THREE.Vector3 };
    uGlow: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: new THREE.Vector2(size[0], size[1]) },
    uPtr: { value: new THREE.Vector3(-9, -9, 0) },
    uGlow: { value: 0.25 },
  };
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSize = uniforms.uSize;
    shader.uniforms.uPtr = uniforms.uPtr;
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRisoUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvRisoUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vRisoUv;
        uniform float uTime, uGlow;
        uniform vec2 uSize;
        uniform vec3 uPtr;
        float rsDots(vec2 pm, float ang, float cell, float phase){
          float c = cos(ang), s = sin(ang);
          vec2 g = mat2(c, -s, s, c) * pm / cell;
          vec2 id = floor(g) + 0.5, f = g - id;
          vec2 cm = mat2(c, s, -s, c) * id * cell;
          vec2 cu = cm / uSize;
          float sun = 1.0 - smoothstep(0.0, 0.62, distance(cm, uSize * vec2(0.5 + 0.1 * phase, 0.62)) / uSize.y);
          float tide = smoothstep(0.75, 0.0, cu.y + 0.12 * sin(cu.x * 5.0 + uTime * 0.5 + phase * 2.0));
          float wave = 0.5 + 0.5 * sin(cu.x * 7.0 - cu.y * 4.0 - uTime * 0.7 + phase * 3.1);
          float tone = mix(sun, tide, step(0.5, phase)) * (0.72 + 0.28 * wave);
          float dp = distance(cm, uPtr.xy);
          tone += uPtr.z * exp(-dp * dp * 7.0) * (0.75 + 0.25 * sin(dp * 22.0 - uTime * 6.0));
          float r = sqrt(clamp(tone, 0.0, 1.0)) * 0.62;
          float aa = fwidth(g.x) * 1.2;
          return (1.0 - smoothstep(r - aa, r + aa, length(f))) * step(0.02, r);
        }`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 pm = vRisoUv * uSize;
          vec3 paper = vec3(0.93, 0.87, 0.92);
          float dv = rsDots(pm, 0.42, 0.034, 0.0);
          float db = rsDots(pm + 0.009, 1.2, 0.041, 1.0);
          vec3 print = paper * mix(vec3(1.0), vec3(0.94, 0.52, 0.66), db * 0.85) * mix(vec3(1.0), vec3(0.41, 0.21, 0.98), dv * 0.92);
          diffuseColor.rgb = print;
          vec2 gl = (vRisoUv - vec2(0.5, 0.58)) * vec2(1.0, 1.25);
          totalEmissiveRadiance += diffuseColor.rgb * uGlow * (0.6 + 0.4 * exp(-dot(gl, gl) * 3.2));
        }`
      );
  };
  mat.customProgramCacheKey = () => "riso";
  return { mat, uniforms };
}

export function makeFinaleFrameMaterial(
  earthRadius: number,
  sunDir: THREE.Vector3
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xefeaf5,
    roughness: 0.7,
    metalness: 0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDir };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp;\nuniform vec3 uSunDir;")
      .replace(
        "#include <opaque_fragment>",
        `{
          float pb = dot(vWp, uSunDir);
          float miss = sqrt(max(dot(vWp, vWp) - pb * pb, 0.0));
          float lit = pb > 0.0 ? 1.0 : smoothstep(${(0.95 * earthRadius).toFixed(2)}, ${(1.1 * earthRadius).toFixed(2)}, miss);
          vec3 toEarth = -normalize(vWp);
          vec3 wc = cross(dFdx(vWp), dFdy(vWp));
          vec3 wn = dot(wc, wc) > 1e-30 ? wc * inversesqrt(dot(wc, wc)) : -toEarth;
          float near = ${(earthRadius * earthRadius).toFixed(1)} / max(dot(vWp, vWp), ${(earthRadius * earthRadius).toFixed(1)});
          float glow = max(dot(wn, toEarth), 0.0) * near;
          outgoingLight = outgoingLight * mix(vec3(0.3, 0.25, 0.62), vec3(1.0), lit) + diffuseColor.rgb * vec3(0.3, 0.2, 0.95) * glow * 0.55;
        }
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => "finale-frame";
  return mat;
}
