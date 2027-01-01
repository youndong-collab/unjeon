/* 국도의 아스팔트와 땅. 결은 실물 사진, 얼룩과 차선과 땜질은 셈으로 */
import * as T from 'three';
import { noiseMap } from './kit.js';
import { PH } from './photo.js';
/* 그늘 지도 : 나무마다 해 반대쪽으로 드리운 그늘을 한 장에 그려 둔다. 먼 곳의 그림자, 차 안으로 드는 볕의 깜박임에 쓴다 */
export class Shade {
  constructor(center, size, sunDir, N = 2048) { this.cx = center[0]; this.cz = center[1]; this.size = size; this.N = N; this.sun = sunDir; const c = this.c = document.createElement('canvas'); c.width = c.height = N; const g = this.g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
    const b = document.createElement('canvas'); b.width = b.height = 64; const q = b.getContext('2d'), r = q.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.6, 'rgba(0,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); this.dot = b; this.k = 1 / Math.tan(Math.asin(sunDir.y)); this.a = Math.atan2(-sunDir.z, -sunDir.x); }
  add(x, z, h, r) { const k = this.N / this.size, g = this.g, L = h * .55 * this.k; g.save(); g.translate((x - this.cx + this.size / 2) * k, (z - this.cz + this.size / 2) * k); g.rotate(this.a); g.drawImage(this.dot, (L - r - h * .32 * this.k) * k, -r * 1.05 * k, (2 * r + h * .64 * this.k) * k, 2.1 * r * k); g.drawImage(this.dot, -r * .8 * k, -r * .8 * k, 1.6 * r * k, 1.6 * r * k); g.restore(); }
  /* 건물 그늘 : 바닥 모양을 해 반대쪽으로 높이만큼 끌고 간다 */
  block(pts, h, dark = .5) { const k = this.N / this.size, g = this.g, L = h * this.k, n = Math.max(1, Math.ceil(L * k / 2)), dx = Math.cos(this.a) * L / n, dz = Math.sin(this.a) * L / n, X = x => (x - this.cx + this.size / 2) * k, Z = z => (z - this.cz + this.size / 2) * k; const c = document.createElement('canvas'), xs = pts.map(p => X(p[0])), zs = pts.map(p => Z(p[1])), m = L * k + 6, x0 = Math.floor(Math.min(...xs) - m), z0 = Math.floor(Math.min(...zs) - m); c.width = Math.ceil(Math.max(...xs) + m) - x0; c.height = Math.ceil(Math.max(...zs) + m) - z0; const q = c.getContext('2d'); q.fillStyle = '#000'; for (let i = 0; i <= n; i++) { q.beginPath(); pts.forEach((p, j) => q[j ? 'lineTo' : 'moveTo'](X(p[0] + dx * i) - x0, Z(p[1] + dz * i) - z0)); q.fill(); } g.globalAlpha = dark; g.drawImage(c, x0, z0); g.globalAlpha = 1; }
  done() { const N = this.N, d = this.g.getImageData(0, 0, N, N).data, a = this.data = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) a[i] = d[i * 4]; const t = this.tex = new T.DataTexture(a, N, N, T.RedFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; this.uni = { value: t }; this.area = { value: new T.Vector3(this.cx, this.cz, this.size) }; return this; }
  at(x, z) { const k = this.N / this.size, i = (x - this.cx + this.size / 2) * k | 0, j = (z - this.cz + this.size / 2) * k | 0; return i < 0 || j < 0 || i >= this.N || j >= this.N ? 1 : this.data[j * this.N + i] / 255; }
}
/* 한 장(60분의 1초) 사이에 차가 나아가는 거리(m). 빠를수록 바닥의 잔 무늬를 눈에 보이는 만큼 번지게 하는 데 쓴다 */
export const MOVE = { value: 0 };
export const SHFAR = [46, 70];                    // 진짜 그림자가 여기서 그늘 지도로 바뀐다
export const inject = (m, sh0, { vp = '', vm = '', fp, fm, fr = '', fn = '', tex = {} }, key) => { m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uN: { value: noiseMap() }, uMv: MOVE, uSh: sh0.uni, uAr: sh0.area }); for (const k in tex) sh.uniforms[k] = { value: tex[k] };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${vp}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; ${vm}`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uN,uSh; uniform float uMv; uniform vec3 uAr; ${Object.keys(tex).map(k => `uniform sampler2D ${k};`).join(' ')} ${fp}`).replace('#include <map_fragment>', fm).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fr}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fn}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { float sm=texture2D(uSh,(vW.xz-uAr.xy)/uAr.z+.5).r, fk=smoothstep(${SHFAR[0].toFixed(1)},${SHFAR[1].toFixed(1)},length(vViewPosition)); float kk=mix(1.,mix(.10,1.,sm*sm),fk); reflectedLight.directDiffuse*=kk; reflectedLight.directSpecular*=kk; reflectedLight.indirectDiffuse*=mix(.62,1.,sm); }`); }; m.customProgramCacheKey = () => key; return m; };
export const LINE = `float ln(float x,float c,float h,float w){ return clamp((h-abs(x-c))/w+.5,0.,1.)*min(1.,2.*h/w); } float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;
export const roadMat = sh => inject(new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .55 }), sh, { tex: { uR: PH.road, uL: PH.leaf }, vp: 'attribute vec2 rd; varying vec2 vRd;', vm: 'vRd=rd;', fp: `varying vec2 vRd; vec3 gTs; float gNr; ${LINE}`, fm: `
  vec2 R=vRd; float X=abs(R.x), w=max(fwidth(R.x),.0008), D=length(vViewPosition), near=1.-smoothstep(4.,34.,D);
  vec4 a=texture2D(uN,R*vec2(.021,.011)), b=texture2D(uN,R*.19), c=texture2D(uN,R*1.7); vec3 p1=texture2D(uR,R*vec2(1.02,.383)).rgb, p2=texture2D(uR,vec2(R.y,-R.x)*vec2(.37,.139)+.3).rgb; gTs=p1; gNr=near;
  float gr=pow(p1.r*2.55,1.9)*mix(1.,pow(p2.r*2.55,1.6),.55); float g=mix(1.,gr,.85)*(1.+.34*(a.r-.5)+.30*(b.g-.5));
  float lane=X-1.75, tr=exp(-pow((abs(lane)-.77)/.30,2.)), oil=exp(-pow(lane/.30,2.)); g*=1.+.13*tr*(.5+a.g); g*=1.-.20*oil*smoothstep(.25,.75,texture2D(uN,vec2(R.x*.3,R.y*.018)).g);
  /* 덧씌운 자리 */
  float pj=floor(R.y/37.), sd=step(0.,R.x), ph=hs(vec2(pj,sd)); vec2 pc=vec2(X-1.75-(ph-.8)*1.2,mod(R.y,37.)-18.); float pl=1.5+9.*fract(ph*7.), pw=.75+.85*fract(ph*13.), inP=step(.66,ph)*step(abs(pc.x),pw)*step(abs(pc.y),pl); g=mix(g,g*.66+.03,inP*.9);
  float se=step(.66,ph)*max(ln(abs(pc.x),pw,.022,w)*step(abs(pc.y),pl+.02),ln(abs(pc.y),pl,.026,max(fwidth(R.y),.001))*step(abs(pc.x),pw));
  /* 금과 그것을 메운 검은 줄 */
  float cn=texture2D(uN,R*vec2(.050,.021)+.31).r-.5+.05*(c.g-.5), cw=max(fwidth(cn),.0006), age=smoothstep(.50,.66,texture2D(uN,R*.0083+.6).g); float ck=clamp((.0030-abs(cn))/cw+.5,0.,1.)*min(1.,.006/cw)*age*(1.-inP);
  float ty=mod(R.y+1.3*(texture2D(uN,vec2(R.x*.11,floor(R.y/23.)*.37)).r-.5),23.)-11.; float tc=ln(ty,0.,.020,max(fwidth(R.y),.001))*step(.45,hs(vec2(floor(R.y/23.),5.)))*(1.-inP); float ctr=ln(R.x,.33+.10*(texture2D(uN,vec2(.3,R.y*.06)).r-.5),.016,w)*smoothstep(.38,.5,a.g); float tar=clamp(max(max(ck,tc),max(se,ctr*.8)),0.,1.); g*=1.-.60*tar;
  vec3 col=vec3(.116,.112,.106)*g; col=mix(col,col*vec3(1.10,1.02,.90)+.012,smoothstep(3.5,4.3,X+.5*(b.r-.5))*.8);
  /* 갓길의 흙모래와 낙엽 */
  float dust=smoothstep(4.15,5.0,X+.75*(b.g-.5)+.35*(c.g-.5)); col=mix(col,vec3(.235,.19,.135)*(.45+.9*c.b)*mix(1.,gr,.5),dust); vec3 lf=texture2D(uL,R*.62).rgb; float shd=1.-texture2D(uSh,(vW.xz-uAr.xy)/uAr.z+.5).r; float lv=smoothstep(.34,.52,dot(lf,vec3(.5,.4,.1)))*smoothstep(.55,.95,shd*1.1+.55*smoothstep(3.3,5.,X)+.4*(c.r-.5)); col=mix(col,lf*.75,lv*.85);
  float wear=clamp(1.05-.42*smoothstep(.50,.78,b.g)-.45*(1.35-gr)*near-.20*tr,.06,1.)*(1.-.75*tar); float y2=ln(X,.17,.066,w), wh=ln(X,3.5,.078,w)*(1.-dust*.8);
  col=mix(col,vec3(.56,.33,.052)*(.72+.34*gr),y2*wear*.94); col=mix(col,vec3(.56,.555,.53)*(.72+.34*gr),wh*wear*.94); diffuseColor.rgb=col;`,
  fr: 'roughnessFactor=mix(.90,.74,tr*.8+oil*.3)-.12*(y2+wh)*wear-.26*tar*(1.-dust); roughnessFactor=clamp(roughnessFactor+.10*(1.-gr),.42,.97);',
  fn: '{ vec3 up=normal; vec3 dx=normalize(dFdx(vViewPosition)), tx=normalize(cross(vec3(viewMatrix[1].xyz),up)+1e-4); tx=normalize(tx-up*dot(tx,up)); vec3 ty=cross(up,tx); vec2 q=(gTs.gb*2.-1.)*gNr*.55; normal=normalize(up+tx*q.x+ty*q.y); }' }, 'road2');
/* kd = (논, 숲바닥, 콘크리트) */
export const landMat = sh => inject(new T.MeshLambertMaterial({ side: 2 }), sh, { tex: { uG: PH.grass, uD: PH.dry, uL: PH.leaf }, vp: 'attribute vec3 kd; varying vec3 vKd;', vm: 'vKd=kd;', fp: `varying vec3 vKd; ${LINE}`, fm: `
  vec2 p=vW.xz; vec4 a=texture2D(uN,p*.0091), b=texture2D(uN,p*.071), c=texture2D(uN,p*.61); float D=length(vViewPosition), fr=smoothstep(18.,110.,D);
  vec3 g1=texture2D(uG,p*.37).rgb, g2=texture2D(uG,p.yx*.083+.4).rgb, d1=texture2D(uD,p*.43).rgb, d2=texture2D(uD,p.yx*.071+.2).rgb;
  vec3 gs=mix(g1,g2,.35+.45*fr)*vec3(.52,.86,.60), ds=mix(d1,d2,.35+.45*fr)*vec3(.50,.47,.36); vec3 grass=mix(gs,ds,smoothstep(.38,.72,a.r*.55+b.r*.3+c.r*.15))*(.62+.5*b.g+.3*c.g);
  vec2 q=mat2(.966,-.259,.259,.966)*p, S=vec2(31.,88.), ce=floor(q/S), f=fract(q/S)*S; float h=hs(ce), fq=max(length(dFdx(q)),length(dFdy(q))), bd=min(min(f.x,S.x-f.x),min(f.y,S.y-f.y))+.6*(c.r-.5);
  float rw=mix(texture2D(uN,vec2(q.x*.9,q.y*.03)).b,.5,fr*.6), fuzz=texture2D(uD,vec2(q.x*.55,q.y*.22)).r; vec3 rice=mix(vec3(.330,.232,.068),vec3(.215,.212,.062),smoothstep(.30,.95,h+.5*(a.g-.5)))*(.42+.55*rw+.62*mix(fuzz,.72,fr)+.35*(b.g-.5)); if(h>.84){ rice=mix(ds*.9,vec3(.155,.118,.072),.45+.3*step(.5,fract(q.x*.55)))*(.7+.6*c.b); }
  vec3 pad=mix(grass*.92,rice,smoothstep(.55-fq*.8,.95+fq*.8,bd)); pad*=1.-.50*ln(bd,.85,.20,max(fq,.02))*(1.-smoothstep(60.,190.,D));
  vec3 l1=texture2D(uL,p*.31).rgb, l2=texture2D(uL,p.yx*.067).rgb; vec3 wood=mix(l1,l2,.3+.5*fr)*vec3(.255,.285,.25)*(.5+.6*b.g); wood=mix(wood,grass*.55,smoothstep(.30,.74,b.r*.6+a.g*.4+.3*(c.r-.5))*.8);
  vec3 conc=vec3(.31,.30,.275)*(.62+.35*b.g+.35*c.b+.25*(texture2D(uN,p*.9).a-.5)*(1.-smoothstep(4.,40.,D)));
  vec3 col=mix(grass,wood,vKd.y); col=mix(col,pad,smoothstep(.45,.55,vKd.x+.12*(c.g-.5))); col=mix(col,conc,smoothstep(.45,.55,vKd.z)); diffuseColor.rgb=col;` }, 'land2');
