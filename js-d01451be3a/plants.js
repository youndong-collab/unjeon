/* 나무와 풀. 잎과 풀은 실물 사진. 가까운 나무는 잎 가지를 단 입체, 먼 나무는 그것을 여러 방향에서 찍어 둔 그림 */
import * as T from 'three';
import { rng, lerp, clamp, paint, merge, at, tint } from './kit.js';
import { AIR } from './sky.js';
import { PH, cutMap, IGN } from './photo.js';
import { WX } from './wet.js';
import { LAMP } from './night.js';

/* kind : 둥근 나무 / 소나무 / 은행나무 / 덤불. tip = 가지 그림의 크기(m), shape = 가지가 놓이는 자리 */
export const KINDS = {
  oak: { h: 9.4, bark: 'bark', wood: [.34, .37, .40], tip: 1.62, n: 250, crown: [0, 5.6, 0, 3.5, 3.5, 3.5], leaf: [.72, .84, .50], r: 3.5, mid: [0, 5.4, 0], shape: r => { const a = r() * 6.283, b = Math.acos(r() * 1.75 - .75), q = .62 + .38 * Math.cbrt(r()), lump = 1 + .16 * Math.sin(a * 3 + b * 4); return [Math.sin(b) * Math.cos(a) * 3.1 * q * lump, 5.6 + Math.cos(b) * 3.0 * q * lump, Math.sin(b) * Math.sin(a) * 3.1 * q * lump]; } },
  pine: { h: 11.5, bark: 'pinebark', wood: [1.0, .80, .72], tip: 1.9, n: 138, crown: [0, 7.6, 0, 3.4, 4.3, 3.4], leaf: [.66, .80, .56], r: 3.6, mid: [0, 6.2, 0], flat: true, shape: r => { const t = Math.floor(r() * 6), a = r() * 6.283 + t, R = [2.5, 3.1, 2.9, 2.4, 1.7, .8][t] * Math.sqrt(.12 + .88 * r()); return [Math.cos(a) * R + Math.sin(t * 2.3) * .7, 5.0 + t * 1.12 + (r() - .5) * .5 - R * .1, Math.sin(a) * R + Math.cos(t * 1.7) * .7]; } },
  ginkgo: { h: 10.6, bark: 'bark', wood: [.42, .45, .48], tip: 1.45, n: 190, crown: [0, 5.8, 0, 2.3, 4.6, 2.3], leaf: [.95, .93, .74], r: 2.3, mid: [0, 5.2, 0], shape: r => { const t = Math.pow(r(), .85), a = r() * 6.283, R = (1 - t * .94) * 2.3 * (.45 + .55 * Math.sqrt(r())) * (1 + .15 * Math.sin(a * 4 + t * 9)) + .12; return [Math.cos(a) * R, 2.3 + t * 7.6, Math.sin(a) * R]; } },
  bush: { h: 2, bark: 'bark', wood: [.5, .5, .5], tip: 1.0, n: 40, crown: [0, .6, 0, 1.3, .9, 1.3], leaf: [.80, .92, .62], r: 1.2, mid: [0, -.1, 0], shape: r => { const a = r() * 6.283, q = Math.sqrt(r()); return [Math.cos(a) * .95 * q, .42 + .72 * r() * (1.2 - q), Math.sin(a) * .95 * q]; } },
};
const NAMES = Object.keys(KINDS), noFlip = '#include <normal_fragment_begin>', flat = 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;';
function build(name, seed) {
  const K = KINDS[name], r = rng(seed), W = [], L = [], c = new T.Vector3(...K.mid), v = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  const tube = (a, b, r0, r1, n) => { const g = new T.CylinderGeometry(r1, r0, a.distanceTo(b) * 1.03, n, 1, true), u = g.attributes.uv, l = a.distanceTo(b); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r0 * 7)), u.getY(i) * l * .8); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize())); g.translate(...a.clone().lerp(b, .5)); W.push(g); };
  const P = Array.from({ length: K.n }, () => K.shape(r));
  if (name !== 'bush') {
    const bd = (r() - .5) * (name === 'pine' ? 1.7 : .7), tr = h => new T.Vector3(bd * Math.sin(h / K.h * 3.2), h, bd * .5 * Math.sin(h / K.h * 4 + 1) - bd * .42), top = K.h * .84, N = 7;
    for (let i = 0; i < N; i++) tube(tr(top * i / N - (i ? 0 : .25)), tr(top * (i + 1) / N), lerp(.20, .035, i / N) * (i ? 1 : 1.5), lerp(.20, .035, (i + 1) / N), 9);
    for (let i = 0; i < 17; i++) { const p = new T.Vector3(...P[i * 5 % K.n]), y = Math.max(1.7, p.y - 1.0 - r() * 1.9), a = tr(Math.min(y, top)), m = a.clone().lerp(p, .5); m.y += name === 'pine' ? .25 : -.18 + r() * .2; const q = a.distanceTo(p); tube(a, m, .035 + .018 * q / 3, .028, 6); tube(m, p, .028, .010, 5); }
  }
  for (let i = 0; i < K.n; i++) {
    const p = new T.Vector3(...P[i]), s = K.tip * (.72 + r() * .55), out = p.clone().sub(c); out.y *= .8; out.normalize(); const d = new T.Vector3(out.x + (r() - .5) * .9, out.y * .7 + (K.flat ? .32 : .28) + (r() - .5) * .7, out.z + (r() - .5) * .9).normalize();      // 가지가 뻗는 쪽
    const side = new T.Vector3(r() - .5, (r() - .5) * (K.flat ? .25 : 1), r() - .5).cross(d).normalize(), nz = new T.Vector3().crossVectors(side, d), g = new T.PlaneGeometry(s, s, 1, 2), q = g.attributes.position, u = g.attributes.uv, cell = r() * 4 | 0, fl = r() < .5;
    for (let j = 0; j < q.count; j++) { const x = q.getX(j), y = q.getY(j) + s * .22, bow = -.10 * s * ((y / s) ** 2 * 2 - .2); v.copy(p).addScaledVector(side, x).addScaledVector(d, y - s * .18).addScaledVector(nz, bow); q.setXYZ(j, v.x, v.y, v.z); u.setXY(j, ((fl ? 1 - u.getX(j) : u.getX(j)) * .992 + .004 + cell % 2) / 2, (u.getY(j) * .992 + .004 + (cell >> 1)) / 2); }
    const n = g.attributes.normal; for (let j = 0; j < n.count; j++) { v.fromBufferAttribute(q, j).sub(c).normalize(); v.y += .30; v.normalize(); n.setXYZ(j, v.x, v.y, v.z); }
    const dep = clamp(p.clone().sub(c).length() / (K.h * .36)), b = lerp(.42, 1.10, dep ** 1.2) * (.80 + r() * .40) * lerp(.80, 1.06, clamp(p.y / K.h)); tint(g, K.leaf[0] * b * (1 + (r() - .5) * .14), K.leaf[1] * b, K.leaf[2] * b * .96); L.push(g);
  }
  return { wood: W.length ? merge(W) : null, leaf: merge(L) };
}
export const NEAR = 64;                          // 이 거리(m)까지 입체
const uCar = { value: new T.Vector3(0, -999, 0) }, uT = { value: 0 }; export const windAt = uT, carAt = uCar;
export function plantKit(renderer, look, { near: NR = NEAR } = {}) {
  const kit = {}, LIT = look.amb * .75 + look.sunPow * .45, glow = `vec3(${look.sunCol.map(v => v.toFixed(3))})`, sd = look.sunDir, VIEWS = 4, N = 256;
  NAMES.forEach((n, i) => {
    const K = KINDS[n], mk = (m, leaf) => { m.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.uniforms.uFade = m.userData.fade;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFd,vTr; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 o0=vec3(0.); \n#ifdef USE_INSTANCING\n o0=instanceMatrix[3].xyz; \n#endif\n float ph=dot(o0.xz,vec2(.7,1.3)); ${leaf ? 'transformed.xz+=vec2(sin(uT*1.3+ph+position.y*.5),cos(uT*1.1+ph*1.7+position.x*.6))*.028*smoothstep(1.,8.,position.y);' : ''} vFd=distance(o0.xz,cameraPosition.xz); ${leaf ? `vec3 sL=vec3(${sd.x.toFixed(4)},${sd.y.toFixed(4)},${sd.z.toFixed(4)}); \n#ifdef USE_INSTANCING\n sL=normalize(transpose(mat3(instanceMatrix))*sL); \n#endif\n vec3 cR=vec3(${K.crown.slice(3).map(v => v.toFixed(2))}), q0=(position-vec3(${K.crown.slice(0, 3).map(v => v.toFixed(2))}))/cR, q1=sL/cR; float A=dot(q1,q1),B=dot(q0,q1),C=dot(q0,q0)-1.02,Dq=B*B-A*C; float path=Dq>0.?max(0.,(-B+sqrt(Dq))/A):0.; vTr=exp(-path*${(2.3 / K.crown[3]).toFixed(3)});` : 'vTr=1.;'}`);
      let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vFd,vTr; uniform float uFade; ${IGN}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if(uFade>.5 && ign(gl_FragCoord.xy)<smoothstep(${(NR - 7).toFixed(1)},${NR.toFixed(1)},vFd)) discard;`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=vTr;');
      if (leaf) f = f.replace('#include <map_fragment>', cutMap()).replace(noFlip, flat).replace('#include <opaque_fragment>', `{ vec3 sv=(viewMatrix*vec4(${sd.x.toFixed(4)},${sd.y.toFixed(4)},${sd.z.toFixed(4)},0.)).xyz; float b=pow(max(dot(-normalize(vViewPosition),sv),0.),2.5); outgoingLight+=diffuseColor.rgb*${glow}*vec3(1.05,1.1,.6)*(.10+.50*b)*vTr*${(look.sunPow * .24).toFixed(3)}; }\n#include <opaque_fragment>`); sh.fragmentShader = f; }; m.customProgramCacheKey = () => 'tree' + (leaf ? n : 0); m.userData.fade = { value: 1 }; return m; };
    kit[n] = { K, forms: [0, 1].map(j => build(n, 50 + i * 7 + j)), leafM: mk(new T.MeshLambertMaterial({ map: PH[n], alphaTest: .42, side: 2, vertexColors: true, alphaToCoverage: true }), true), woodM: mk(new T.MeshLambertMaterial({ map: PH[K.bark], color: new T.Color(...K.wood) }), false) };
    kit[n].leafM.defines = { USE_UV: '' };
  });
  /* 멀리 세울 그림 찍기 : 네 방향에서, 그 방향에서 본 햇빛 그대로 */
  const cols = NAMES.length * 2, rt = new T.WebGLRenderTarget(N * cols, N * VIEWS, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, type: T.HalfFloatType, anisotropy: 2 });
  const sc = new T.Scene(), sun = new T.DirectionalLight(new T.Color(...look.sunCol), look.sunPow); sun.position.copy(look.sunDir); sc.add(sun, new T.HemisphereLight(new T.Color(...look.skyAmb), new T.Color(.30, .27, .16), look.amb));
  const auto = renderer.autoClear, old = renderer.getRenderTarget(), cc = new T.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.autoClear = false; renderer.setClearColor(0, 0); rt.scissorTest = true;
  NAMES.forEach((n, i) => [0, 1].forEach(j => { const g = new T.Group(), f = kit[n].forms[j]; g.add(new T.Mesh(f.leaf, kit[n].leafM)); if (f.wood) g.add(new T.Mesh(f.wood, kit[n].woodM)); kit[n].leafM.userData.fade.value = kit[n].woodM.userData.fade.value = 0; sc.add(g); const s = KINDS[n].h * 1.12;
    for (let w = 0; w < VIEWS; w++) { const a = w * Math.PI / 2, cam = new T.OrthographicCamera(-s / 2, s / 2, s * .97, -s * .03, .1, 60); cam.position.set(-Math.sin(a) * 30, 0, Math.cos(a) * 30); cam.rotation.y = -a; cam.updateMatrixWorld(); rt.viewport.set((i * 2 + j) * N, w * N, N, N); rt.scissor.set((i * 2 + j) * N, w * N, N, N); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); } sc.remove(g); kit[n].leafM.userData.fade.value = kit[n].woodM.userData.fade.value = 1; }));
  rt.scissorTest = false; renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.autoClear = auto;
  /* list : { kind, form, x, y, z, s 크기, c [색], w 뒤집기, near 가까우면 입체로 바뀌는 나무 } */
  const q = new T.PlaneGeometry(1, 1), quads = list => {
    const g = new T.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = list.length; const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 3), c = new Float32Array(n * 3);
    list.forEach((t, i) => { const l = t.c ?? [t.l ?? 1, t.l ?? 1, t.l ?? 1]; a.set([t.x, t.y, t.z, KINDS[t.kind].h * 1.12 * t.s], i * 4); b.set([NAMES.indexOf(t.kind) * 2 + (t.form ?? t.v ?? i % 2), t.w ?? 0, t.near ? 1 : 0], i * 3); c.set(l, i * 3); });
    g.setAttribute('iP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('iK', new T.InstancedBufferAttribute(b, 3)); g.setAttribute('iC', new T.InstancedBufferAttribute(c, 3)); return g; };
  /* part(나무) 를 주면 그 값이 같은 나무끼리 묶어, 눈에 드는 묶음만 가까운 것부터 그린다 */
  kit.far = (list, part) => {
    const m = new T.ShaderMaterial({ fog: false, side: 2, uniforms: { t: { value: rt.texture }, ...(WX.dim ? LAMP.u : {}) }, vertexShader: `attribute vec4 iP; attribute vec3 iK,iC; varying vec2 vU,vL; varying vec3 vV,vC; varying float vF; void main(){ vec3 f=cameraPosition-iP.xyz; f.y=0.; float D=length(f); f/=max(D,.001); vF=iK.z>.5?smoothstep(${(NR - 7).toFixed(1)},${NR.toFixed(1)},D):1.; vec3 r=vec3(f.z,0.,-f.x); vec2 q=vec2(position.x,position.y+.47)*iP.w; vec3 p=iP.xyz+r*q.x+vec3(0.,q.y,0.);
      float az=atan(-f.x,f.z)/1.5707963+.28*sin(iP.x*7.3+iP.z*3.1); float w=mod(floor(az+.5)+4.,4.); vec2 u=uv; if(iK.y>.5) u.x=1.-u.x; vU=vec2((iK.x+clamp(u.x,.006,.994))/${cols}.,(w+clamp(u.y,.006,.994))/${VIEWS}.); vL=vec2(0.,uv.y); vC=iC; vec4 mv=viewMatrix*vec4(p,1.); vV=mv.xyz; gl_Position=vF<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 vU,vL; varying vec3 vV,vC; varying float vF; ${AIR.glsl} ${LAMP.glsl} ${IGN} void main(){ vec4 c=texture2D(t,vU); float d=length(vV); if(c.a<mix(.42,.20,clamp(d/420.,0.,1.))||ign(gl_FragCoord.xy)>=vF) discard; vec3 k=c.rgb/max(c.a,.05)*vC*mix(.50,1.,smoothstep(.0,.45,vL.y));${WX.dim ? ` if(d<260.) k+=k*${(1 / LIT).toFixed(4)}*lampOn(vV,normalize(-vV));` : ''} gl_FragColor=vec4(haze(k,vV),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    if (!part) { const o = new T.Mesh(quads(list), m); o.frustumCulled = false; return o; }
    const B = new Map(), G = new T.Group(); for (const t of list) { const k = part(t); B.has(k) ? B.get(k).push(t) : B.set(k, [t]); }
    for (const l of B.values()) { const b = new T.Box3(), v = new T.Vector3(); let h = 0; for (const t of l) { const H = KINDS[t.kind].h * 1.12 * t.s; h = Math.max(h, H); b.expandByPoint(v.set(t.x, t.y, t.z)); b.expandByPoint(v.set(t.x, t.y + H, t.z)); } const g = quads(l); g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += h * .6; G.add(new T.Mesh(g, m)); }
    return G;
  };
  const inst = (n, j, count) => { const f = kit[n].forms[j], R = []; for (const [g, m] of [[f.leaf, kit[n].leafM], [f.wood, kit[n].woodM]]) { if (!g) continue; const o = new T.InstancedMesh(g, m, count); o.castShadow = true; o.receiveShadow = false; if (m === kit[n].leafM) { o.setColorAt(0, new T.Color(1, 1, 1)); } R.push(o); } return R; };
  const M = new T.Matrix4(), V = new T.Vector3(), C = new T.Color(), put = (os, i, t) => { M.makeRotationY(t.ry ?? i * 2.4).scale(V.set(t.s, t.s, t.s)).setPosition(t.x, t.y, t.z); for (const o of os) o.setMatrixAt(i, M); const c = t.c ?? [t.l ?? 1, t.l ?? 1, t.l ?? 1]; os[0].setColorAt(i, C.setRGB(...c)); };
  kit.near = (list, group) => { for (const n of NAMES) for (const j of [0, 1]) { const L = list.filter((t, i) => t.kind === n && i % 2 === j); if (!L.length) continue; const os = inst(n, j, L.length); L.forEach((t, i) => put(os, i, t)); os.forEach(o => { o.computeBoundingSphere(); group.add(o); }); } };
  /* 달리는 동안 차 둘레의 나무만 입체로 */
  kit.moving = (list, group, max = 70) => { const S = {}, L = list.filter(t => t.near), cell = new Map(), key = (x, z) => (x >> 5) * 4096 + (z >> 5); for (const n of NAMES) for (const j of [0, 1]) { S[n + j] = inst(n, j, max); S[n + j].forEach(o => { o.count = 0; o.frustumCulled = false; group.add(o); }); } for (const t of L) { const k = key(t.x + 4096, t.z + 4096); cell.has(k) ? cell.get(k).push(t) : cell.set(k, [t]); } let px = 1e9, pz = 1e9;
    return (x, z) => { if (Math.hypot(x - px, z - pz) < 5) return; px = x; pz = z; const cnt = {}, R = NR + 6; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const t of cell.get(key(x + 4096 + a * 32, z + 4096 + b * 32)) ?? []) { if ((t.x - x) ** 2 + (t.z - z) ** 2 > R * R) continue; const k = t.kind + t.form, i = cnt[k] ?? 0; if (i >= max) continue; put(S[k], i, t); cnt[k] = i + 1; } for (const k in S) for (const o of S[k]) { o.count = cnt[k] ?? 0; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }; };
  return kit;
}
/* ---- 풀포기 ---- 그림 칸 : 0 푸른 풀, 1 섞인 풀, 2 마른 풀, 3 키 큰 풀 (tuft) / 4·5 벼, 6·7 코스모스 (crop) */
const UVCELL = [[0, .5], [.5, .5], [0, 0], [.5, 0]];
export function tuftGeo() { const q = [0, 1].map(i => { const g = new T.PlaneGeometry(1, 1); g.translate(0, .5 - .03, 0); g.rotateY(i * 1.9 + .2); return g; }); return merge(q); }
/* data : 포기마다 8개 값 [x, y, z, 너비, 돌린 각, 밝기, 칸, 높이]. far = 이 거리에서 땅으로 잦아든다 */
export function tuftMat(map, look, far) {
  const m = new T.MeshLambertMaterial({ map, alphaTest: .36, side: 2, alphaToCoverage: true }), sd = look.sunDir; m.defines = { USE_UV: '' };
  m.onBeforeCompile = sh => { sh.uniforms.uCar = uCar; sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,iB; uniform vec3 uCar; uniform float uT; varying float vLt; varying vec2 vCu,vUq;')
      .replace('#include <begin_vertex>', `float gD=distance(iA.xz,uCar.xz), gS=1.-smoothstep(${(far * .62).toFixed(1)},${far.toFixed(1)},gD+6.*fract(iA.x*3.7)); float cr=cos(iB.x), sr=sin(iB.x); vec3 transformed=vec3(position.x*iA.w,position.y*iB.w*gS,position.z*iA.w); transformed.xz=mat2(cr,-sr,sr,cr)*transformed.xz; float gw=position.y*position.y*iB.w; transformed.x+=gw*(.05*sin(uT*1.7+iA.x*.6+iA.z*.35)+.02*sin(uT*4.1+iA.z*2.)); transformed+=iA.xyz; if(gS<.02) transformed=vec3(0.,-999.,0.);
      vLt=iB.y; vUq=uv; float cl=mod(iB.z,4.); vCu=vec2((cl==1.||cl==3.)?.5:0.,cl<2.?.5:0.)+clamp(uv,.006,.994)*.5;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLt; varying vec2 vCu,vUq;').replace('#include <map_fragment>', `${cutMap('vCu')} { float e=min(vUq.x,1.-vUq.x); float rg=fract(sin(floor(vUq.x*46.+vLt*57.)*12.9898)*43758.5453), rg2=fract(sin(floor(vUq.x*17.+vLt*31.)*78.233)*43758.5453); diffuseColor.a*=smoothstep(.0,.20,e+vUq.y*.55-.05)*step(.03+.17*rg*rg2+.10*rg*(1.-smoothstep(.0,.3,e)),vUq.y); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.22,1.34,.88),vec3(.120,.128,.040),.66*(1.-smoothstep(.03,.34,vUq.y)))*vLt; }`).replace(noFlip, flat)
      .replace('#include <opaque_fragment>', `{ vec3 sv=(viewMatrix*vec4(${sd.x.toFixed(4)},${sd.y.toFixed(4)},${sd.z.toFixed(4)},0.)).xyz; float b=pow(max(dot(-normalize(vViewPosition),sv),0.),3.); outgoingLight+=diffuseColor.rgb*reflectedLight.directDiffuse*b*.9; }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'tuft' + far; return m;
}
export function tuftMesh(geo, mat, data, c, R) { const g = new T.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); const b = new T.InstancedInterleavedBuffer(data, 8); g.setAttribute('iA', new T.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = data.length / 8; g.boundingSphere = new T.Sphere(new T.Vector3(...c), R); const o = new T.Mesh(g, mat); o.receiveShadow = true; return o; }
/* 서킷 시안이 쓰는 옛 방식(한 번에 심기) */
export function grassArt(seed, o) { return o; }
export function tufts(list, art, w, h, look) { const d = new Float32Array(list.length * 8); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; list.forEach((t, i) => { d.set([t.x, t.y, t.z, w * t.s * 1.3, t.ry, t.l, i % 3, h * t.s * 1.2], i * 8); x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }); return tuftMesh(tuftGeo(), tuftMat(PH.tuft, look, 400), d, [(x0 + x1) / 2, 0, (z0 + z1) / 2], Math.hypot(x1 - x0, z1 - z0)); }
