/* 하늘과 빛, 멀수록 뿌옇게 보이는 공기. 길마다 look 하나로 정한다 */
import * as T from 'three';
import { noiseMap, lerp } from './kit.js';
import { PH } from './photo.js';
import { hourSky } from './night.js';
const v3 = a => `vec3(${a.map(v => v.toFixed(5)).join(',')})`;
const ORIG = T.ShaderChunk.opaque_fragment;
/* u = 안개 낀 날에만 쓰는 값 */
export const AIR = { glsl: '', u: {} };

/* 모든 재질의 안개를 바꿔 끼운다. 밝기 보정 전에 섞어야 먼 산이 자연스럽다 */
export function setAir(L) {
  const s = L.sunDir;
  if (L.fog) return thick(L); AIR.glsl = `
  vec3 airColor(vec3 d){ float k=max(dot(d,${v3([s.x, s.y, s.z])}),0.); float h=clamp(1.-abs(d.y)*2.2,0.,1.);
    return mix(${v3(L.haze)},${v3(L.hazeSun)},(.28*k*k+.72*pow(k,9.))*h); }
  vec3 haze(vec3 c, vec3 view){ float d=length(view); vec3 w=normalize((vec4(view,0.)*viewMatrix).xyz);
    return mix(c, airColor(w), 1.-exp(-pow(d*${L.density.toFixed(6)},1.15))); }`; weave(L);
}
function weave(L) {
  T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAir;\n#endif';
  T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vAir = mvPosition.xyz;\n#endif';
  T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vAir;\n${AIR.glsl}\n#endif`;
  T.ShaderChunk.opaque_fragment = ORIG + '\n#ifdef USE_FOG\n gl_FragColor.rgb = haze(gl_FragColor.rgb, vAir);\n#endif';
  T.ShaderChunk.fog_fragment = '';
  /* 사진처럼 : 밝은 곳이 타지 않으면서 색과 명암은 또렷하게 */
  const P = T.ShaderChunk.tonemapping_pars_fragment, K = 'color = AgXOutsetMatrix * color;'; if (!P.includes('PUNCH') && P.includes(K)) T.ShaderChunk.tonemapping_pars_fragment = P.replace(K, '/*PUNCH*/ color=pow(max(color,0.),vec3(' + (L.punch ?? [1.15, 1.24])[0].toFixed(3) + ')); color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,' + (L.punch ?? [1.15, 1.24])[1].toFixed(3) + '); ' + K);
}
/* 땅에 깔린 안개. 높이 top(m)까지 짙고 그 위로 soft(m)에 걸쳐 걷힌다. 눈에서 그곳까지 가는 길에 안개를 얼마나 지나는지 높이를 따라 적분해, 안개 속에서는 앞이 안 보이고 위로 올라서면 발아래 깔린 구름이 된다.
   uFg = [1m마다의 짙기, top, soft]. 짙기는 달리는 동안 뭉쳤다 옅어졌다 한다(drift) */
function thick(L) {
  const s = L.sunDir, F = L.fog, u = AIR.u.uFg = { value: new Float32Array([F.rho, F.top, F.soft, 0]) };
  AIR.glsl = `
  uniform vec4 uFg;
  float fogG(float y){ return -uFg.z*log(1.+exp(clamp((uFg.y-y)/uFg.z,-30.,30.))); }
  float fogD(vec3 view){ float d=length(view), y0=cameraPosition.y, dy=(vec4(view,0.)*viewMatrix).y; return uFg.x*d*(abs(dy)>.5?(fogG(y0+dy)-fogG(y0))/dy:1./(1.+exp(clamp((y0+.5*dy-uFg.y)/uFg.z,-30.,30.)))); }
  vec3 airColor(vec3 d){ float k=max(dot(normalize(vec3(d.x,0.,d.z)),${v3([s.x, 0, s.z].map(v => v / Math.hypot(s.x, s.z)))}),0.), up=smoothstep(-4.,24.,cameraPosition.y-uFg.y);
    return mix(${v3(L.haze)},${v3(L.hazeSun)},.30*k*k+.70*pow(k,7.))*(1.+.22*clamp(d.y,0.,1.)+.20*up*smoothstep(.02,-.12,d.y)); }
  float skyVeil(vec3 d){ return exp(uFg.x*fogG(cameraPosition.y)/max(d.y,.004)); }
  vec3 haze(vec3 c, vec3 view){ vec3 w=normalize((vec4(view,0.)*viewMatrix).xyz); return mix(c, airColor(w), 1.-exp(-fogD(view)-length(view)*${L.density.toFixed(6)})); }`; weave(L);
}
export function drift(x, z, rho) { const u = AIR.u.uFg; if (u) u.value[0] = rho * lerp(.68, 1.36, .5 + .25 * (Math.sin(x * .0126 + 1.3) + Math.sin(z * .0151 + .4 + x * .004))); }
/* 찍은 하늘. 해의 방향이 look의 sunDir과 겹치도록 돌려 놓는다. 밝기는 0~1로 눌러 담은 것을 되편다 */
const SUNPX = .59976;
function photoSky(L) {
  const s = L.sunDir, az = Math.atan2(s.x, -s.z);
  const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { t: { value: PH.sky }, uDisc: { value: 1 }, uMax: { value: 30 }, uGain: { value: L.skyGain ?? 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D t; uniform float uDisc,uMax,uGain; ${AIR.glsl}
    void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,-1.,1.)); el=max(el,mix(.17,.6632,clamp(el/.6632,0.,1.))); vec2 u=vec2(${SUNPX}+(atan(d.x,-d.z)-${az.toFixed(5)})/6.2831853, clamp(el/1.5707963,.002,.998));
      vec3 c=texture2D(t,u).rgb; c*=c; c=min(c/max(1.-c,.004),vec3(uMax)); float m=dot(c,vec3(.25,.6,.15)); c=max(mix(vec3(m),c,1.55),0.); c*=pow(max(m,.02)/.75,.42)*uGain;
      c=mix(airColor(normalize(vec3(d.x,.02,d.z))),c,smoothstep(-.005,.085,d.y)); c+=uDisc*${v3(L.sunCol)}*60.*smoothstep(.99985,.99996,dot(d,${v3([s.x, s.y, s.z])}));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new T.Mesh(new T.SphereGeometry(40, 64, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
export function makeSky(L) {
  if (L.photo) return photoSky(L); if (L.sky) return hourSky(L);
  const s = L.sunDir;
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uN: { value: noiseMap() }, uT: { value: 0 }, uDisc: { value: 1 }, ...AIR.u },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uN; uniform float uT,uDisc; ${AIR.glsl}
    float f(vec2 p){ return texture2D(uN,p).r*.55+texture2D(uN,p*2.7+.3).r*.27+texture2D(uN,p*7.1+.7).g*.18; }
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 sun=${v3([s.x, s.y, s.z])};
      vec3 top=${v3(L.top)}, mid=${v3(L.mid)}; vec3 c=mix(mid,top,pow(smoothstep(0.,.75,y),.62));
      float k=max(dot(d,sun),0.); c+=${v3(L.hazeSun)}*(.10*pow(k,6.)+.28*pow(k,60.));
      vec2 p=d.xz/(d.y+.11)*.055+vec2(uT*.0004,0.)+${v3(L.cloudAt ?? [0, 0, 0])}.xy; float warp=texture2D(uN,p*.6).g*.16;
      float n=f(p*vec2(1.,1.9)+warp), n2=f(p*vec2(1.,1.9)+warp+sun.xz*.012);
      float cov=smoothstep(${(L.cloud[0]).toFixed(3)},${(L.cloud[1]).toFixed(3)},n); float lit=clamp(.62+(n-n2)*4.+.25*k,0.,1.2);
      vec3 cc=mix(${v3(L.cloudDark)},${v3(L.cloudLit)},lit)+${v3(L.hazeSun)}*.5*pow(k,14.)*(1.-cov*.6);
      c=mix(c,cc,cov*${(L.cloudMax ?? .85).toFixed(2)}*smoothstep(.0,.16,y));
      c=mix(airColor(normalize(vec3(d.x,0.02,d.z))),c,smoothstep(-.01,.2,d.y));
      ${L.fog ? 'c=mix(airColor(d),c,skyVeil(d));' : ''} c+=uDisc*${v3(L.sunCol)}*26.*smoothstep(.99985,.99996,dot(d,sun));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new T.Mesh(new T.SphereGeometry(40, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
/* 하늘에서 오는 빛(반사 포함) */
export function skyLight(renderer, L, ground = [.16, .15, .10]) {
  const gray = (c, k = .5) => { const m = c[0] * .25 + c[1] * .6 + c[2] * .15; return [lerp(c[0], m * 1.04, k), lerp(c[1], m, k), lerp(c[2], m * .97, k)]; };   // 그늘이 너무 파래지지 않게
  const sc = new T.Scene(), sky = makeSky(L.photo || L.sky ? L : { ...L, top: gray(L.top), mid: gray(L.mid) }); sky.material.uniforms.uDisc.value = 0; if (L.photo) sky.material.uniforms.uMax.value = 5; sc.add(sky);
  const g = new T.Mesh(new T.CircleGeometry(38, 32), new T.MeshBasicMaterial({ color: new T.Color(...ground), fog: false })); g.rotation.x = -Math.PI / 2; g.position.y = -2.2; sc.add(g);
  const pm = new T.PMREMGenerator(renderer), rt = pm.fromScene(sc, .01, .1, 100); pm.dispose(); return rt.texture;
}
