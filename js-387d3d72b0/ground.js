/* 아스팔트와 땅의 재질, 가드레일·표지판 같은 길가 물건 */
import * as T from 'three';
import { rng, noiseMap, paint, loft, merge, at, many, lerp } from './kit.js';
import { WX } from './wet.js';
/* 전조등을 온 쪽으로 되쏘는 반사지. 밤에만 쓰인다 */
export const retro = (m, k) => { if (WX.dim) m.defines = { ...m.defines, RETRO: k.toFixed(2) }; return m; };
const inject = (m, { vp = '', vm = '', fp, fm, fr = '' }, key) => { m.onBeforeCompile = sh => { sh.uniforms.uN = { value: noiseMap() };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${vp}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; ${vm}`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uN; ${fp}`).replace('#include <map_fragment>', fm).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fr}`); }; m.customProgramCacheKey = () => key; return m; };
const LINE = `float ln(float x,float c,float h,float w){ return clamp((h-abs(x-c))/w+.5,0.,1.)*min(1.,2.*h/w); } float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;
const ASPH = `vec2 R=vRd.xy; vec4 a=texture2D(uN,R*vec2(.021,.013)), b=texture2D(uN,R*.23), c=texture2D(uN,R*2.3), e=texture2D(uN,R*.93); float w=max(fwidth(R.x),.0008), near=1.-smoothstep(5.,40.,length(vViewPosition));
  float g=.9+.26*(a.r-.5)+.22*(b.g-.5)+.34*(c.b-.5)+near*.62*(e.a-.5); float wet=0.; `;
export const roadMat = () => inject(new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .9 }), { vp: 'attribute vec2 rd; varying vec2 vRd;', vm: 'vRd=rd;', fp: `varying vec2 vRd; ${LINE}`, fm: `${ASPH}
  float lane=abs(R.x)-1.75, tr=exp(-pow((abs(lane)-.76)/.27,2.)); g*=1.-.15*tr; g*=1.-.10*exp(-pow(lane/.28,2.));
  float pj=floor(R.y/41.), ph=hs(vec2(pj,sign(R.x))); vec2 pc=vec2(abs(R.x)-1.9,mod(R.y,41.)-20.); float pl=2.+9.*fract(ph*7.); float inP=step(.62,ph)*step(abs(pc.x),1.45)*step(abs(pc.y),pl); g=mix(g,g*.72,inP);
  float se=step(.62,ph)*max(ln(abs(pc.x),1.45,.03,w)*step(abs(pc.y),pl),ln(abs(pc.y),pl,.04,fwidth(R.y))*step(abs(pc.x),1.45)); g*=1.-.55*se;
  float ck=texture2D(uN,R*vec2(.045,.028)+.31).r-.5, cw=max(fwidth(ck),.0008); float crack=clamp((.0035-abs(ck))/cw+.5,0.,1.)*min(1.,.007/cw)*smoothstep(.45,.62,texture2D(uN,R*.011+.6).g); g*=1.-.62*crack;
  vec3 col=vec3(.130,.124,.114)*g; float sh=smoothstep(3.66,4.1,abs(R.x)+.3*(b.r-.5)); col=mix(col,vec3(.165,.152,.13)*g,sh*.75); col=mix(col,vec3(.19,.165,.12)*(.6+.8*c.b),smoothstep(4.55,5.05,abs(R.x)+.5*(b.g-.5)));
  float wear=clamp(.92-.9*smoothstep(.52,.74,b.g)-.5*(c.b-.45)*near-.3*tr,0.,1.); float y2=ln(abs(R.x),.16,.062,w), wh=ln(abs(R.x),3.5,.075,w);
  col=mix(col,vec3(.62,.36,.045)*(.8+.3*c.b),y2*wear); col=mix(col,vec3(.60,.60,.57)*(.8+.3*c.b),wh*wear); diffuseColor.rgb=col;`, fr: 'roughnessFactor=mix(.93,.80,tr)-.12*(y2+wh)*wear;' }, 'road');
export const trackMat = () => inject(new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .9 }), { vp: 'attribute vec2 rd; attribute float rl; varying vec3 vRd;', vm: 'vRd=vec3(rd,rl);', fp: `varying vec3 vRd; ${LINE}`, fm: `${ASPH}
  float off=R.x-vRd.z, rub=exp(-pow(off/1.5,2.)), st=.5+.5*texture2D(uN,vec2(R.x*1.1,R.y*.004)).b; g*=1.-.40*rub*(.55+.6*st); g*=1.+.10*smoothstep(1.6,3.2,abs(off));
  float sk=0.; for(int i=0;i<3;i++){ float fi=float(i), sg=floor(R.y/38.+fi*.37), hh=hs(vec2(sg,fi+3.)); float yy=fract(R.y/38.+fi*.37), cx=vRd.z+(hh-.5)*3.4+(yy-.5)*(hh-.4)*2.2; sk+=step(.35,hh)*smoothstep(.05,.3,yy)*smoothstep(1.,.7,yy)*(ln(R.x,cx-.76,.085,w)+ln(R.x,cx+.76,.085,w))*(.45+.5*st*hh); } g*=1.-.30*min(sk,1.);
  float seam=ln(R.x,.0,.018,w)+ln(abs(R.x),3.9,.014,w); g*=1.-.3*seam; vec3 col=vec3(.120,.117,.112)*g;
  float wh=ln(abs(R.x),5.78,.09,w), wear=clamp(1.05-.5*smoothstep(.5,.75,b.g)-.35*rub,0.,1.); col=mix(col,vec3(.64,.64,.62)*(.85+.25*c.b),wh*wear); diffuseColor.rgb=col;`, fr: 'roughnessFactor=.92-.16*rub-.1*wh;' }, 'track');
/* kd = (논, 숲바닥, 자갈) */
export const landMat = () => inject(new T.MeshLambertMaterial({ side: 2 }), { vp: 'attribute vec3 kd; varying vec3 vKd;', vm: 'vKd=kd;', fp: `varying vec3 vKd; ${LINE}`, fm: `
  vec2 p=vW.xz; vec4 a=texture2D(uN,p*.0107), b=texture2D(uN,p*.083), c=texture2D(uN,p*.77); float fr=length(vViewPosition);
  vec3 grass=mix(vec3(.082,.108,.026),vec3(.175,.165,.05),smoothstep(.3,.75,a.r*.6+b.r*.4))*(.55+.5*b.g+.55*c.b);
  vec2 q=mat2(.966,-.259,.259,.966)*p, S=vec2(31.,88.), ce=floor(q/S), f=fract(q/S)*S; float h=hs(ce), bd=min(min(f.x,S.x-f.x),min(f.y,S.y-f.y))+.5*(c.r-.5);
  float row=texture2D(uN,vec2(q.x*.8,q.y*.02)).b; vec3 rice=mix(vec3(.43,.285,.062),vec3(.27,.265,.055),smoothstep(.35,.95,h+.35*(a.g-.5)))*(.50+.62*row+.55*(c.b-.3)); if(h>.86) rice=mix(vec3(.25,.19,.105),vec3(.17,.135,.075),step(.5,fract(q.x*1.6)))*(.7+.6*c.b);
  vec3 pad=mix(grass*1.05,rice,smoothstep(.55,.85,bd)); pad*=1.-.45*ln(bd,.75,.22,max(fwidth(bd),.02));
  vec3 wood=vec3(.072,.058,.03)*(.5+.6*b.g+.6*c.b); wood=mix(wood,grass*.8,smoothstep(.45,.7,b.r));
  vec3 grav=vec3(.37,.325,.255)*(.50+.55*c.b+.75*(texture2D(uN,p*.9).a-.5)*(1.-smoothstep(6.,60.,fr))+.35*b.g+.10*sin(p.x*3.1+p.y*5.+3.*b.r));
  vec3 col=grass; col=mix(col,wood,vKd.y); col=mix(col,pad,smoothstep(.45,.55,vKd.x)); col=mix(col,grav,smoothstep(.45,.55,vKd.z+.3*(b.g-.5))); diffuseColor.rgb=col;` }, 'land');
export const hillMat = (base = [.040, .062, .020], alt = [.085, .088, .026]) => inject(new T.MeshLambertMaterial(), { fp: LINE, fm: `vec4 a=texture2D(uN,vW.xz*.0021), b=texture2D(uN,(vW.xz+vW.y*.7)*.013), c=texture2D(uN,(vW.xz+vW.yy)*.055); diffuseColor.rgb=mix(vec3(${base}),vec3(${alt}),smoothstep(.42,.7,a.g*.5+b.r*.5))*(.35+.75*b.g+.75*c.b);` }, 'hill' + base);

export const galva = () => new T.MeshStandardMaterial({ color: 0x868a8b, metalness: .45, roughness: .58, envMapIntensity: .8, side: 2 });
/* 물결 모양 가드레일 */
export function guard(C, s0, s1, off, { tiers = 1, gap = 4, y = 0, ends = [1, 1] } = {}) {
  const G = new T.Group(), m = galva(), sgn = off > 0 ? -1 : 1, sec = []; for (let j = 0; j <= 12; j++) { const t = j / 12; sec.push([sgn * (.035 * Math.sin(t * Math.PI * 4 - Math.PI / 2) + .035), (t - .5) * .31]); }
  for (let k = 0; k < tiers; k++) { const rows = [], n = Math.round((s1 - s0) / 2); for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), dip = Math.max(ends[0] ? 1 - (s - s0) / 6 : 0, ends[1] ? 1 - (s1 - s) / 6 : 0, 0) ** 1.6 * .4; rows.push(sec.map(([dx, dy]) => C.pos(s, off + dx, y + .56 + k * .33 + dy - dip))); } const o = new T.Mesh(loft(rows), m); o.castShadow = o.receiveShadow = true; G.add(o); }
  const L = []; for (let s = s0 + 3; s < s1 - 2; s += gap) { const [x, yy, z] = C.pos(s, off - sgn * .09, y + .3 + (tiers - 1) * .17); L.push({ x, y: yy, z, ry: -C.at(s).th }); } const post = new T.CylinderGeometry(.057, .057, .95 + (tiers - 1) * .34, 10); G.add(many(post, m, L)); return G;
}
export function sign(C, s, off, map, w, h, { y = 2.1, posts = 1, round = false, tri = false, r = .03 } = {}) {
  const G = new T.Group(), m = galva(), g = round ? new T.CircleGeometry(w / 2, 40) : new T.PlaneGeometry(w, h); const face = new T.Mesh(g, retro(new T.MeshStandardMaterial({ map, roughness: .5, alphaTest: tri ? .5 : 0, envMapIntensity: .8 }), 11)), back = new T.Mesh(g.clone().rotateY(Math.PI), Object.assign(m.clone(), tri ? { alphaMap: null } : {})); face.position.set(0, y + h / 2, .05); back.position.set(0, y + h / 2, .035); face.castShadow = true; G.add(face); if (!tri) G.add(back);
  for (let i = 0; i < posts; i++) { const p = new T.Mesh(new T.CylinderGeometry(r * (posts > 1 ? 1.6 : 1), r * (posts > 1 ? 1.6 : 1), y + h, 12), m); p.position.set(posts > 1 ? lerp(-w * .32, w * .32, i / (posts - 1)) : 0, (y + h) / 2 - .1, -.02); p.castShadow = true; G.add(p); }
  const [x, yy, z] = C.pos(s, off); G.position.set(x, yy, z); G.rotation.y = -C.at(s).th - .05; return G;
}
const KF = '"Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
export const art = {
  limit: n => paint(256, 256, (g, w) => { g.fillStyle = '#c51f22'; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.fillStyle = '#f1f1ec'; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.fill(); g.fillStyle = '#16181b'; g.font = `800 122px Arial,${KF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 136); }),
  curve: right => paint(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.lineJoin = 'round'; g.beginPath(); g.moveTo(128, 30); g.lineTo(236, 218); g.lineTo(20, 218); g.closePath(); g.lineWidth = 34; g.strokeStyle = '#c51f22'; g.stroke(); g.fillStyle = '#f0b51c'; g.fill(); if (!right) { g.translate(256, 0); g.scale(-1, 1); } g.strokeStyle = '#16181b'; g.lineWidth = 17; g.beginPath(); g.moveTo(112, 204); g.lineTo(112, 160); g.quadraticCurveTo(114, 134, 146, 118); g.stroke(); g.fillStyle = '#16181b'; g.beginPath(); g.moveTo(132, 96); g.lineTo(172, 104); g.lineTo(150, 138); g.fill(); }),
  way: rows => paint(1024, 512, (g, w, h) => { g.fillStyle = '#0d5b3c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#eef2ee'; g.lineWidth = 9; g.beginPath(); g.roundRect(16, 16, w - 32, h - 32, 26); g.stroke(); g.fillStyle = '#eef2ee'; g.textBaseline = 'middle'; rows.forEach(([n, en, km], i) => { const y = 145 + i * 220; g.textAlign = 'left'; g.font = `700 112px ${KF}`; g.fillText(n, 200, y - 14); g.font = `600 44px Arial`; g.fillText(en, 204, y + 68); g.textAlign = 'right'; g.font = `700 104px Arial`; g.fillText(km, 870, y); g.font = `600 52px Arial`; g.fillText('km', 960, y + 22); g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(112, y + 52); g.lineTo(112, y - 42); g.moveTo(80, y - 10); g.lineTo(112, y - 46); g.lineTo(144, y - 10); g.stroke(); }); }),
  board: n => paint(256, 256, (g, w) => { g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, w); g.fillStyle = '#15171a'; g.font = '800 128px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 138); }),
};
