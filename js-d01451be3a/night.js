/* 해 질 녘과 밤, 안개 낀 새벽. 하늘과 빛깔, 전조등이 비추는 모양, 가로등, 마주 오는 차의 불빛, 별과 달.
   조명을 여러 개 두면 휴대폰에 무겁다. 그래서 전조등의 배광(어느 쪽으로 얼마나 비추는지)을 그림 한 장에 담아 두고, 바깥의 모든 재질이 제 자리에서 그 그림을 읽어 밝아지게 한다.
   해가 진 뒤에는 또렷한 그림자가 없으므로 비 오는 날처럼 그림자 그리기를 쉬고, 아낀 만큼을 불빛에 쓴다. 낮에는 이 파일이 아무것도 끼워 넣지 않는다 */
import * as T from 'three';
import { clamp, lerp, smooth, rng, at, merge, tint, paint } from './kit.js';
import { PH } from './photo.js';
import { AIR } from './sky.js';
import { WX } from './wet.js';
const D = Math.PI / 180, dir = (az, el) => new T.Vector3(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)), UP = new T.Vector3(.05, .997, .055).normalize(), v3 = a => `vec3(${a.map(v => (+v).toFixed(5)).join(',')})`;
/* 빛만 더하고 투명도는 그대로 둔다. 그림의 투명도는 바깥(1)과 차 안(0)을 가르는 표라서, 여기에 더하면 서킷의 속도 번짐이 그 자리를 까맣게 칠한다 */
const GLOW = { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthWrite: false };
/* ---- 때마다의 빛 ---- 해는 아침 10시 20분에 AZ 57도에 있었으므로 지는 쪽은 197도, 달이 뜨는 쪽은 그 맞은편이다.
   lamp = 내 전조등, pool = 가로등, panel = 계기판 밝기, dome = 차 안에 도는 빛, env = 하늘빛이 바깥을 비추는 몫 */
const LOOKS = {
  dusk: { photo: false, sky: 'dusk', sunDir: dir(197, 3.2), sunCol: [1, .56, .32], sunPow: .30, skyAmb: [.60, .62, .80], amb: .52, haze: [.165, .180, .250], hazeSun: [1.05, .50, .22], punch: [1.20, 1.42], density: .00030, ground: [.040, .038, .036], glare: .008, lamp: 330, pool: .50, panel: .92, dome: .32, env: .66, inSun: 0, tint: .30 },
  night: { photo: false, sky: 'night', sunDir: dir(349, 13.6), sunCol: [.74, .86, 1.06], sunPow: .060, skyAmb: [.66, .80, 1.10], amb: .050, haze: [.0125, .0165, .0260], hazeSun: [.0230, .0280, .0390], punch: [1.04, 1.12], density: .00042, ground: [.0050, .0054, .0050], glare: .0010, lamp: 1250, pool: 1, panel: .62, dome: .36, env: 1.5, inSun: 0, tint: .035 },
  /* 해 뜨기 직전. 빛은 온 하늘에서 고르게 오고, 안개가 그 빛을 머금어 땅보다 밝다 */
  dawn: { photo: false, sky: 'dawn', sunDir: dir(5, 2.6), sunCol: [.95, .88, .86], sunPow: .36, skyAmb: [.74, .80, .92], amb: 1.0, haze: [.405, .440, .500], hazeSun: [1.02, .845, .690], punch: [1.12, 1.18], density: .00032, ground: [.095, .098, .095], glare: .012, lamp: 300, pool: .55, panel: .95, dome: .56, env: 1.05, inSun: 0, tint: .40, fog: { rho: .0255, top: 34, soft: 9 } },
  dawnWet: { sunDir: UP, sunCol: [.84, .92, 1.06], sunPow: .28, skyAmb: [.74, .84, 1.02], amb: .62, top: [.180, .206, .252], mid: [.256, .284, .332], cloudDark: [.165, .186, .228], cloudLit: [.292, .318, .366], haze: [.262, .290, .338], hazeSun: [.285, .305, .345], punch: [1.08, 1.12], density: .0006, ground: [.026, .027, .026], glare: .006, lamp: 480, pool: .7, panel: .82, dome: .24, env: .74, inSun: 0, tint: .30, fog: { rho: .0200, top: 46, soft: 12 } },
  duskWet: { sunDir: UP, sunCol: [.84, .92, 1.10], sunPow: .22, skyAmb: [.74, .84, 1.06], amb: .30, top: [.090, .108, .148], mid: [.150, .172, .220], cloudDark: [.074, .088, .122], cloudLit: [.172, .192, .236], haze: [.134, .152, .194], hazeSun: [.150, .162, .198], punch: [1.10, 1.14], ground: [.020, .021, .020], glare: .006, lamp: 560, pool: .7, panel: .80, dome: .20, env: .72, inSun: 0, tint: .30 },
  nightWet: { sunDir: UP, sunCol: [.78, .88, 1.04], sunPow: .020, skyAmb: [.74, .84, 1.04], amb: .022, top: [.0072, .0088, .0126], mid: [.0130, .0154, .0208], cloudDark: [.0062, .0076, .0110], cloudLit: [.0146, .0170, .0224], haze: [.0108, .0130, .0178], hazeSun: [.0120, .0140, .0188], punch: [1.02, 1.08], ground: [.0020, .0021, .0020], glare: .0010, lamp: 1750, pool: 1.05, panel: .58, dome: .34, env: 1.7, inSun: 0, tint: .03 },
};
export const CLOCK = { day: [10, 20], dusk: [18, 38], night: [21, 40], dawn: [6, 2] }, TEMP = { day: [17, 13], dusk: [18, 14], night: [12, 11], dawn: [8, 9] };
/* 길을 짓기 전에 부른다. 비 오는 날의 빛으로 바꾼 뒤라면 그 위에 덧씌운다 */
/* az = 그 길의 낮(10시 20분) 해가 있던 방향(도). 해는 거기서 140도 더 돌아간 쪽으로 지고, 달은 292도 쪽에 뜬다(moon = 그 높이). more = 그 길에서만 다른 값 */
export function setHour(look, when, { az = 57, moon = 13.6, more = {} } = {}) { WX.dim = when; WX.flat = true; const k = when + (WX.rain ? 'Wet' : ''); Object.assign(look, LOOKS[k], LOOKS[k].sky ? { sunDir: when === 'dawn' ? dir(az - 52, 2.6) : when === 'dusk' ? dir(az + 140, 3.2) : dir(az + 292, moon) } : {}, { shadeDir: UP }, more[k]); if (WX.rain) { WX.haze = look.haze; WX.mid = look.mid; } return look; }

/* ---- 재질이 읽는 값 ---- 낱낱의 재질이 값을 베껴 가도 같은 배열을 가리키므로, 여기만 고치면 모두에 닿는다 */
const F = n => new Float32Array(n), U = { uLC: { value: F(16) }, uLO: { value: F(16) }, uLW: { value: F(16) }, uLK: { value: F(4) }, uLT: { value: F(3) }, uPa: { value: F(3) }, uPc: { value: F(4) }, uBm: { value: null }, uPl: { value: null } };
/* 배광. 가로 = 옆으로 기운 정도(-1.4~1.4), 세로 = 위아래(-.62~.24), 모두 1m 앞에서의 거리. R 하향등, G 상향등이 더하는 몫, B 뒷등.
   하향등은 위가 칼로 자른 듯 어둡고, 오른쪽(갓길)만 15도로 들려 표지와 사람을 비춘다. 마주 오는 차의 눈은 이 선 위에 있다 */
export const BEAM = { w: 256, h: 256, x: 1.4, y0: -.62, y1: .24 };
export function beamAt(h, v) {
  const e = (x, s, p = 2) => Math.exp(-(Math.abs(x / s) ** p)), vc = -.0098 + clamp(h, 0, .15) * .23, b = Math.max(0, vc - v), cut = smooth(vc + .005, vc - .009, v), low = smooth(-.60, -.34, v) * (1 - .42 * smooth(.045, .20, b));
  return [cut * low * (e(h - .03, .135) * Math.exp(-b / .030) + .44 * e(h, .38) * Math.exp(-b / .085) + .17 * e(h, .80, 2.6) * Math.exp(-((b / .21) ** 1.3))) + .0075 * e(h, .62) * smooth(.24, .05, v), 1.55 * e(h, .125) * e(v - .003, .034) + .46 * e(h, .36) * e(v, .085), e(h, .75) * e(v + .05, .42) * smooth(.24, .10, v)];
}
function beamTex() {
  const { w, h, x, y0, y1 } = BEAM, d = new Uint16Array(w * h * 4), r = rng(21), line = Array.from({ length: w }, () => r()), f = T.DataUtils.toHalfFloat;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const H = ((i + .5) / w * 2 - 1) * x, V = lerp(y0, y1, (j + .5) / h), edge = Math.min(1, Math.min(i, w - 1 - i, j, h - 1 - j) / 6), b = beamAt(H, V), k = (j * w + i) * 4, g = .94 + .12 * (line[i] * .5 + (line[i - 1] ?? .5) * .25 + (line[i + 1] ?? .5) * .25); for (let c = 0; c < 3; c++) d[k + c] = f(b[c] * edge * (c < 2 ? g : 1)); d[k + 3] = f(1); }
  const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
/* q = 등에서 본 자리(오른쪽, 위, 앞). 거친 아스팔트와 풀은 비스듬히 비춰도 빛이 온 쪽(운전자)으로 꽤 되돌아온다. 그 몫이 gLm, 표지와 유도봉의 반사지처럼 그대로 되쏘는 몫이 gRt */
const GLSL = `uniform mat4 uLC,uLO,uLW; uniform vec4 uLK; uniform vec3 uLT,uPa; uniform vec4 uPc; uniform sampler2D uBm,uPl; float gRt=0.,gLm=.38;
  vec3 bmTap(vec3 q){ if(q.z<.08) return vec3(0.); vec2 t=q.xy/q.z; return texture2D(uBm,vec2(t.x*${(.5 / BEAM.x).toFixed(5)}+.5,(t.y-(${BEAM.y0.toFixed(3)}))*${(1 / (BEAM.y1 - BEAM.y0)).toFixed(5)})).rgb/(dot(q,q)+.4); }
  const vec3 WHT=vec3(1.,.975,.925), SOD=vec3(1.,.735,.43);
  /* 되비치는 빛 = 이것 x 바탕색. P = 눈에서 본 자리, N = 면의 방향 */
  vec3 lampOn(vec3 P, vec3 N){ vec3 sum=vec3(0.);
    if(uLK.x>0.){ vec3 q=(uLC*vec4(P,1.)).xyz; float d2=dot(q,q); if(q.z>.0&&d2<160000.){ vec3 a=bmTap(q+vec3(.67,0.,0.))+bmTap(q-vec3(.67,0.,0.)); float e=(a.r+a.g*uLK.y)*uLK.x, c=dot(mat3(uLC)*N,-q)*inversesqrt(d2); e*=mix(gLm,1.,max(c,0.))*smoothstep(-.22,.02,c)+gRt*smoothstep(-.1,.4,c); sum+=WHT*e; } }
    if(uLK.z>0.){ vec3 q=(uLO*vec4(P,1.)).xyz; float d2=dot(q,q); if(q.z>.0&&d2<40000.){ vec3 a=bmTap(q); float c=dot(mat3(uLO)*N,-q)*inversesqrt(d2); sum+=uLT*uLK.z*mix(a.r,a.b,uLK.w)*(.26+.74*max(c,0.))*smoothstep(-.1,.05,c); } }
    vec3 w=(uLW*vec4(P,1.)).xyz; vec2 m=(w.xz-uPa.xy)/uPa.z+.5; float p=texture2D(uPl,m).r; if(p>.004){ float ny=dot(N,vec3(uLW[0][1],uLW[1][1],uLW[2][1])); sum+=uPc.rgb*p*p*mix(uPc.w,1.,max(ny,0.)); }
    return sum/(1.+.10*dot(sum,vec3(.3333))); }`;
export const LAMP = { glsl: '', u: U, flip: P => P };
/* 안개를 바꿔 끼운 뒤(setAir)에 부른다 */
export function lampsOn() {
  U.uBm.value = beamTex(); U.uPl.value = new T.DataTexture(new Uint8Array(4), 1, 1, T.RedFormat); U.uPl.value.needsUpdate = true; LAMP.glsl = GLSL; const C = T.ShaderChunk; C.fog_pars_fragment = C.fog_pars_fragment.replace(/#endif\s*$/, `${GLSL}\n#endif`);
  C.lights_fragment_end += '\n#ifdef USE_FOG\n#ifdef RETRO\n gRt=RETRO;\n#endif\n totalEmissiveRadiance+=diffuseColor.rgb*.3183*lampOn(vAir,normal);\n#endif';
  Object.assign(U, AIR.u); for (const k of ['physical', 'standard', 'lambert']) Object.assign(T.ShaderLib[k].uniforms, U); Object.assign(T.ShaderLib.basic.uniforms, AIR.u);
}

/* ---- 하늘 ---- 구름은 낮 하늘 사진에서 구름인 곳만 골라 쓰고, 빛깔은 해가 진 쪽과의 각도와 높이로 새로 칠한다 */
export function hourSky(L) {
  const s = L.sunDir, az = Math.atan2(s.x, -s.z), dawn = L.sky === 'dawn', dusk = dawn || L.sky === 'dusk', TURN = dusk ? .815 : .895;
  const mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { t: { value: PH.sky }, uDisc: { value: 1 }, ...AIR.u }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D t; uniform float uDisc; ${AIR.glsl}
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.99,78.23)),dot(i+vec2(1.,0.),vec2(12.99,78.23)),dot(i+vec2(0.,1.),vec2(12.99,78.23)),dot(i+1.,vec2(12.99,78.23))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
    void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,-1.,1.)), a=atan(d.x,-d.z)-(${az.toFixed(5)}), e=max(el,0.)*57.2958; float ca=cos(a), ps=.5+.5*ca;
      /* 구름 : 사진에서 푸른 기가 적은 곳 */
      float pe=${dusk ? '.46+max(el,0.)*1.75' : '.37+max(el,0.)*1.5'}; vec3 p=texture2D(t,vec2(${TURN.toFixed(3)}+a/6.2831853,clamp(pe/1.5707963,.002,.998))).rgb; float lu=dot(p,vec3(.25,.6,.15)), cl=smoothstep(.60,.93,p.r/max(p.b,.01))*smoothstep(.34,.72,lu), th=smoothstep(.45,.80,lu);
      vec3 c;
      ${dusk ? `float w=pow(ps,2.2), w2=pow(ps,7.);
      vec3 low=mix(vec3(.160,.185,.285),mix(vec3(.66,.33,.22),vec3(1.95,.80,.20),w2),w), mid=mix(vec3(.335,.265,.345),vec3(1.00,.60,.33),w), up=mix(vec3(.135,.205,.360),vec3(.290,.370,.480),w), top=vec3(.040,.090,.215);
      c=mix(low,mid,smoothstep(1.,mix(9.,7.,w),e)); c=mix(c,up,smoothstep(mix(9.,8.,w),mix(21.,25.,w),e)); c=mix(c,top,smoothstep(18.,68.,e));
      /* 해가 이미 산 너머라 구름은 밑에서 빛을 받는다. 얇은 가장자리는 붉게 타고 두꺼운 속은 잿빛 보라로 남는다 */
      vec3 lit=mix(vec3(.62,.335,.370),mix(vec3(1.25,.48,.26),vec3(2.10,.86,.24),w2),w), sh=mix(vec3(.150,.155,.235),vec3(.30,.205,.235),w); lit=mix(lit,mix(vec3(.50,.30,.37),vec3(1.00,.43,.33),w),smoothstep(12.,40.,e));
      c=mix(c,mix(lit,sh,smoothstep(.15,.95,th)*.80),cl*.90*smoothstep(1.,6.,e));
      c+=vec3(1.25,.52,.16)*exp(-e*e/26.)*pow(max(ca,0.),26.)*.75;` : `vec3 m=vec3(${[s.x, s.y, s.z].map(v => v.toFixed(5))}); float k=max(dot(d,m),0.), an=acos(min(k,1.))*57.2958;
      c=mix(vec3(.0200,.0250,.0365),vec3(.0100,.0140,.0250),smoothstep(0.,16.,e)); c=mix(c,vec3(.0046,.0074,.0155),smoothstep(12.,62.,e)); c+=vec3(.0130,.0090,.0050)*exp(-e/5.5)*pow(.5+.5*cos(a-2.35),6.);      /* 먼 읍내의 불빛이 밤하늘에 번진다 */
      float gl=exp(-an/7.5)*.050+exp(-an/22.)*.020; c+=vec3(.80,.90,1.05)*gl*(1.-.5*cl); c=mix(c,vec3(.0125,.0150,.0215)+vec3(.86,.94,1.05)*(exp(-an/9.)*.115+exp(-an/30.)*.022)*(1.-.45*th),cl*.80*smoothstep(1.,7.,e));
      { vec3 mx=normalize(cross(vec3(0.,1.,0.),m)), my=cross(m,mx); vec2 q=vec2(dot(d,mx),dot(d,my))/.0066; float r=length(q), disc=1.-smoothstep(.93,1.05,r); float sp=.60+.40*smoothstep(.30,.62,n2(q*2.1+3.)*.6+n2(q*4.3+9.)*.4), lim=smoothstep(-.96,-.52,q.x*.94+q.y*.34+.10*(1.-r*r)); c=mix(c,vec3(1.00,.965,.87)*1.75*sp*lim+.008,disc*uDisc*(1.-.55*cl)); }`}
      ${dawn ? '/* 새벽빛은 저녁놀보다 옅고 차다 */ c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,.66)*vec3(1.,1.02,1.08)*1.30;' : ''}
      c=mix(airColor(normalize(vec3(d.x,.02,d.z))),c,smoothstep(-.005,.060,d.y)); ${L.fog ? 'c=mix(airColor(d),c,skyVeil(d));' : ''} gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const m = new T.Mesh(new T.SphereGeometry(40, 64, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
/* 별 : 점마다 크기와 밝기가 다르다. 화면에서 늘 한 점보다 크게 그려 깜박이지 않는다 */
function stars(L, k = 1) {
  const r = rng(77), P = [], A = [], m = L.sunDir; for (let i = 0; i < 2200; i++) { const y = r() ** .9 * .98 + .02, a = r() * 6.2832, q = Math.sqrt(1 - y * y), x = Math.cos(a) * q, z = Math.sin(a) * q, near = Math.acos(clamp(x * m.x + y * m.y + z * m.z)) / D; const b = (r() ** 6 * 1.7 + .10) * smooth(2, 26, near) * smooth(.03, .24, y) * k; if (b < .012) continue; P.push(x * 40, y * 40, z * 40); A.push(b, r()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sb', new T.Float32BufferAttribute(A, 2));
  const o = new T.Points(g, new T.ShaderMaterial({ ...GLOW, fog: false, uniforms: { uR: { value: 1 } }, vertexShader: 'attribute vec2 sb; uniform float uR; varying vec3 vC; void main(){ vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); p.z=p.w*.99999; gl_Position=p; gl_PointSize=uR*(1.9+1.3*sqrt(sb.x)); vC=mix(vec3(1.,.86,.70),vec3(.78,.88,1.10),sb.y)*sb.x; }',
    fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=max(0.,1.-dot(q,q)); gl_FragColor=vec4(vC*a*a*.62,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); o.frustumCulled = false; o.renderOrder = 11; o.layers.set(5); return o;
}

/* ---- 가로등과 창의 불빛 ---- posts = [[s, 옆]], 땅에 고이는 빛은 길 둘레를 내려다본 그림 한 장에 적어 둔다 */
export function street(S, C, H, { mid, size, posts, glow = [], bulbs = [] }) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / size, X = x => (x - mid[0] + size / 2) * k, Z = z => (z - mid[1] + size / 2) * k; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  const spot = (x, z, R, p) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), R * k); for (let i = 0; i <= 10; i++) { const u = i / 10, d = u * R / 6.2, I = p / (1 + d * d) ** 1.9 * (1 - smooth(.72, 1, u)); q.addColorStop(u, `rgba(255,255,255,${Math.sqrt(Math.max(0, I)).toFixed(4)})`); } g.fillStyle = q; g.beginPath(); g.arc(X(x), Z(z), R * k, 0, 7); g.fill(); };
  const arm = [], head = [], lit = [], lamps = [];
  for (const [s, sd, own] of posts) { const o = sd * (own ?? 8.1), [x, y, z] = H(s, o), q = C.at(s), rx = -Math.cos(q.th) * sd, rz = -Math.sin(q.th) * sd, ry = Math.atan2(-rz, rx), y0 = y + 6.55, lx = x + rx * 1.62, lz = z + rz * 1.62; if (own) arm.push(at(new T.CylinderGeometry(.055, .085, 6.9, 10), x, y + 3.35, z)); arm.push(at(at(new T.CylinderGeometry(.027, .030, 1.5, 8), .75, .13, 0, 0, 0, Math.PI / 2 + .17), x, y0, z, 0, ry)); head.push(at(at(new T.BoxGeometry(.52, .085, .22), 1.62, .26, 0, 0, 0, .10), x, y0, z, 0, ry)); lit.push(at(at(new T.BoxGeometry(.38, .02, .16), 1.62, .212, 0, 0, 0, .10), x, y0, z, 0, ry)); lamps.push({ x: lx, y: y0 + .18, z: lz }); spot(lx, lz, 24, .85); }
  for (const [x, z, R, p] of glow) spot(x, z, R, p); for (const [x, y, z] of bulbs) { lit.push(at(new T.BoxGeometry(.5, .05, .12), x, y, z)); lamps.push({ x, y: y - .06, z, w: .34, far: 300 }); }
  pools(g, N, mid, size); U.uPc.value.set([8.5, 6.2475, 3.655, .34]);
  const gm = new T.MeshStandardMaterial({ color: 0x6c7072, roughness: .6, metalness: .3 }); S.add(new T.Mesh(merge(arm), gm), new T.Mesh(merge(head), gm), new T.Mesh(merge(lit), new T.MeshBasicMaterial({ color: new T.Color(9, 6.9, 4.3) }))); return lamps;
}

/* 그린 그림을 땅에 고인 빛의 지도로 삼는다. 셈할 때 쓰도록 표도 돌려준다 */
function pools(g, N, mid, size) { const d = g.getImageData(0, 0, N, N).data, a = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) a[i] = d[i * 4]; const t = new T.DataTexture(a, N, N, T.RedFormat); t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uPl.value = t; U.uPa.value.set([mid[0], mid[1], size]); return a; }
/* 서킷의 조명탑 : 24m 높이에서 트랙 쪽으로 눕혀 비춘다. masts = [등의 x, y, z, 비추는 쪽 dx, dz], spots = 지붕과 피트의 등이 땅에 만드는 밝은 자리 [x, z, 반지름, 세기], lit = 켜진 등의 모양 */
export function flood(S, masts, { mid, size, spots = [], lit = [], lamps = [] }) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), k = N / size; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  const blob = (x, z, a, rx, rz, p) => { g.save(); g.translate((x - mid[0] + size / 2) * k, (z - mid[1] + size / 2) * k); g.rotate(a); g.scale(rx * k, rz * k); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (let i = 0; i <= 12; i++) { const u = i / 12, I = p * (1 - smooth(.10, 1, u)) ** 1.7; q.addColorStop(u, `rgba(255,255,255,${Math.sqrt(Math.max(0, I)).toFixed(4)})`); } g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  for (const [x, y, z, dx, dz] of masts) { blob(x + dx * 30, z + dz * 30, Math.atan2(dz, dx), 47, 88, .62); lamps.push({ x: x + dx * .3, y, z: z + dz * .3, dx, dz, c: [2.3, 2.45, 2.5], w: 1.5, k: .55, soft: 2600, far: 9000 }); } for (const [x, z, R, p] of spots) blob(x, z, 0, R, R, p);
  const a = pools(g, N, mid, size), at2 = (x, z) => { const i = Math.round((x - mid[0] + size / 2) * k), j = Math.round((z - mid[1] + size / 2) * k); return i < 0 || j < 0 || i >= N || j >= N ? 0 : (a[j * N + i] / 255) ** 2; }; U.uPc.value.set([8.2, 8.8, 9.0, .52]);
  S.add(new T.Mesh(merge(lit), new T.MeshBasicMaterial({ color: new T.Color(8.5, 9.1, 9.4) }))); return { lamps, glowAt: at2 };
}

/* ---- 불빛의 번짐과 등의 자리 ---- */
const HEAD = { sedan: [.66, .665, -2.28, [1, .965, .90]], suv: [.70, .79, -2.22, [1, .97, .92]], truck: [.63, .79, -2.50, [1, .80, .52]] }, TAIL = { sedan: [.66, .83, 2.34], suv: [.70, .94, 2.28], truck: [.64, .65, 2.56] };
export class Lights {
  /* full = 경주차. 등을 모두 켜고 달린다 */
  constructor(W, L, traffic, { far = true, full = false } = {}) {
    this.full = full;     this.W = W; this.L = L; this.tr = traffic; this.hb = 0; this.on = 1; this.flash = 0; this.from = new T.Vector3(0, 0, -1); this.see = traffic ? traffic.cars.map(() => 0) : []; this.want = this.see.slice(); this.k = 0; this.wet = WX.rain; const G = this.group = new T.Group(), posts = W.lamps ?? [], n = this.n = this.see.length * 4 + posts.length, q = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); this.posts = posts;
    g.index = q.index; g.attributes.position = q.attributes.position; this.A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); for (const a of [this.A, this.B]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('iP', this.A); g.setAttribute('iC', this.B); g.instanceCount = n;
    posts.forEach((p, i) => { const k = this.see.length * 4 + i, [r, g, b] = p.c ?? [1.5, 1.08, .62], m = (L.pool ?? 1) * (p.w < .5 ? .5 : 1); this.A.setXYZW(k, p.x, p.y, p.z, 1); this.B.setXYZW(k, r * m, g * m, b * m, p.w ?? .62); });
    /* iP.w : 눈 쪽으로 당겨 그리는 정도(가로등 1, 차 .5 = 길바닥이 번짐의 아래쪽을 자르지 않게). iC.w : 번지는 크기 */
    const fog = !!L.fog, m = new T.ShaderMaterial({ ...GLOW, fog: false, uniforms: { ...AIR.u }, vertexShader: `${fog ? AIR.glsl : ''} attribute vec4 iP,iC; varying vec2 vQ; varying vec3 vC; varying vec2 vK; void main(){ vec4 p=viewMatrix*vec4(iP.xyz,1.); float D=max(-p.z,.01), R=(.42+D*.021)*iC.w${fog ? '*1.7' : ''}; if(D<1.2||iC.r+iC.g+iC.b<.003){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 c=projectionMatrix*vec4(p.xy+position.xy*R,p.z,1.), b=projectionMatrix*vec4(p.xyz*(iP.w>.9?1.-min(.02,.6/D):iP.w),1.); c.z=b.z/b.w*c.w; gl_Position=c; vQ=position.xy; /* 눈부신 가운데의 크기와, 눈과 유리에서 번진 테의 세기 */ vK=vec2((.062+D*.00135)/R,.20*pow(min(1.,55./D),.55)${fog ? '*3.2' : ''}); vC=iC.rgb*exp(-${fog ? 'fogD(p.xyz)*.62' : `D*${(L.density * .9).toFixed(6)}`}); }`,
      fragmentShader: `varying vec2 vQ,vK; varying vec3 vC; void main(){ float l=dot(vQ,vQ); if(l>1.) discard; float r=sqrt(l), c=l/(vK.x*vK.x), h=1.-r; gl_FragColor=vec4(vC*(9.*exp(-c)+.8*exp(-c*.16)+vK.y*h*h*h/(1.+26.*l)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); this.glow = new T.Mesh(g, m); this.glow.frustumCulled = false; this.glow.renderOrder = 12; G.add(this.glow); if (WX.dim === 'night' && !WX.rain) G.add(this.stars = stars(L));
    if (far) G.add(this.town(WX.dim === 'night' ? 1 : .55, fog));
  }
  /* 산자락에 드문드문 보이는 먼 집들의 불빛 */
  town(k, fog) { const r = rng(31), P = [], A = [], m = this.W.mid ?? [0, 0], own = this.W.town; /* 산길과 서킷은 집이 있을 만한 자리를 길이 정해 준다 */ if (own) for (const [x, y, z] of own) { P.push(x, y, z); A.push((.25 + .75 * r() * r()) * k, r() < .28 ? 1 : 0); } else for (let i = 0; i < 46; i++) { const c = [[2.0, 610], [2.35, 690], [3.9, 640], [5.3, 660], [.55, 640]][i % 5], a = c[0] + (r() - .5) * .22, R = c[1] + (r() - .5) * 90; P.push(m[0] + Math.sin(a) * R, 3 + r() * 9, m[1] - Math.cos(a) * R); A.push((.25 + .75 * r() * r()) * k, r() < .28 ? 1 : 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sb', new T.Float32BufferAttribute(A, 2)); this.dots = new T.Points(g, new T.ShaderMaterial({ ...GLOW, fog: false, uniforms: { uR: { value: 1 }, ...AIR.u }, vertexShader: (fog ? AIR.glsl : '') + 'attribute vec2 sb; uniform float uR; varying vec3 vC; void main(){ vec4 p=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=uR*2.6; vC=mix(vec3(1.,.70,.38),vec3(.85,.95,1.),sb.y)*sb.x*exp(p.z*.0006' + (fog ? '-fogD(p.xyz)*.8' : '') + '); }',
      fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=max(0.,1.-dot(q,q)); gl_FragColor=vec4(vC*a*a*.95,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.dots.frustumCulled = false; this.dots.renderOrder = 10.5; return this.dots; }
  /* 눈에서 그 차의 등까지 땅과 나무가 가리는가. 한 장에 한 대씩만 셈한다 */
  sight(e, c) { const C = this.W.C, y1 = c.y + .7; let k = 1; for (let i = 1; i < 13; i++) { const t = i / 13, x = lerp(e.x, c.x, t), z = lerp(e.z, c.z, t), y = lerp(e.y, y1, t); if (C.height(x, z) > y + .12) return 0; if (this.W.shade && this.W.shade.at(x, z) < .62) k *= .72; } return k < .12 ? 0 : k; }
  /* 차가 움직인 뒤, 그리기 전에 한 번. eye = 눈의 자리 */
  step(dt, car, eye) {
    const cars = this.tr?.cars ?? [], n = cars.length, A = this.A, B = this.B, L = this.L, all = !dt; for (let i = 0; i < n; i++) if (all || i === this.k % n) this.want[i] = cars[i].live ? this.sight(eye, cars[i]) : 0; this.k++;
    let best = null, bd = 1e9, near = 1e9; cars.forEach((c, i) => {
      this.see[i] = c.live ? (all ? this.want[i] : lerp(this.see[i], this.want[i], Math.min(1, dt * 9))) : 0; const [hx, hy, hz, col] = HEAD[c.kind], [tx, ty, tz] = TAIL[c.kind], f = [Math.sin(c.psi ?? 0), -Math.cos(c.psi ?? 0)], r = [-f[1], f[0]], dx = eye.x - (c.x ?? 0), dz = eye.z - (c.z ?? 0), d = Math.hypot(dx, dz) || 1, face = (dx * f[0] + dz * f[1]) / d, ang = Math.acos(clamp(Math.abs(face))) / D, on = this.see[i] * (c.lit ?? 1), fore = -(dx * Math.sin(car.psi) - dz * Math.cos(car.psi)) > 0;
      /* 하향등은 정면에서도 눈높이로는 조금만 온다. 비껴 보면 더 어둡다. 길이 굽이치면 밝은 곳이 눈을 스친다 */
      const h = face > 0 ? on * (.62 * Math.exp(-((ang / 9) ** 2)) + .30 * Math.exp(-((ang / 34) ** 2)) + .05) * (c.hit ? .7 : 1) : 0, t = face < 0 ? on * (.5 + .5 * Math.exp(-((ang / 40) ** 2))) * .20 * (c.brk ? 2.8 : 1) : 0;
      for (const s of [0, 1]) { const q = s ? 1 : -1, a = i * 4 + s, b = i * 4 + 2 + s; A.setXYZW(a, (c.x ?? 0) + f[0] * -hz + r[0] * hx * q, (c.y ?? 0) + hy, (c.z ?? 0) + f[1] * -hz + r[1] * hx * q, .5); B.setXYZW(a, col[0] * h, col[1] * h, col[2] * h, 1); A.setXYZW(b, (c.x ?? 0) - f[0] * tz + r[0] * tx * q, (c.y ?? 0) + ty, (c.z ?? 0) - f[1] * tz + r[1] * tx * q, .5); B.setXYZW(b, 1.1 * t, .05 * t, .03 * t, .5); }
      if (!c.live) return; if (on > .2 && face > .2 && -(dx * Math.sin(car.psi) - dz * Math.cos(car.psi)) > d * .6) near = Math.min(near, d); /* 앞차를 눈부시게 하지 않는다 */ if (on > .2 && face < -.2 && fore && d < 250) near = Math.min(near, d); /* 세상을 비추는 다른 차의 앞등은 하나뿐. 마주 오는 차를 먼저, 그다음이 앞차와 뒤차 */ const q = c.dir > 0 ? d + 150 : d; if ((c.dir > 0 ? d < 110 && !c.hit && (c.lit ?? 1) : face > -.5) && q < bd) { bd = q; best = { c, f, r, hz, hy, col, d, face, h }; } }); const near1 = best;
    A.needsUpdate = B.needsUpdate = true;
    /* 상향등 자동 : 어두운 길에서 시속 35km를 넘으면 켜지고, 마주 오는 차가 보이거나 마을에 들면 내려간다 */
    const ok = WX.dim === 'night' && !this.wet && car.kmh > (this.hi ? 25 : 35) && near > 420 && !(this.W.lit?.(car.s)); this.calm = ok ? (this.calm ?? 9) + dt : 0; /* 한번 내려가면 1.5초는 기다린다. 나무 사이로 보였다 말았다 하는 차에 껌벅이지 않게 */ const hi = ok && (all || this.calm > 1.5); this.hi = hi; if (this.full) this.hb = 1; else this.hb = all ? +hi : clamp(this.hb + (hi ? dt * 2.6 : -dt * 7), 0, 1);
    /* 등에서 본 자리로 바꾸는 표 : 세상 → (오른쪽, 위, 앞) */
    const S = Math.sin(car.psi), K = Math.cos(car.psi), y = car.yG + car.heave + .665; this.mine = frame(car.x + S * 2.2, y, car.z - K * 2.2, car.psi, car.pG + car.pitch * .9, car.rG + car.roll * .9); this.back = frame(car.x - S * 2.25, y + .15, car.z + K * 2.25, car.psi + Math.PI, -car.pG, 0); this.stop = car.brk > .04 ? 1 : 0;
    /* 비추는 차가 바뀔 때는 먼저 어두워졌다가 새 차로 넘어간다 */ if (all) this.who = best?.c; this.dimK = clamp((this.dimK ?? 1) + (best && best.c === this.who ? dt * 4 : -dt * 5), all ? 1 : 0, 1); if (best && best.c !== this.who) { if (this.dimK <= 0 || !this.who?.live) { this.who = best.c; this.dimK = 0; } else { const c = this.who, [, hy, hz, col] = HEAD[c.kind]; best = { c, f: [Math.sin(c.psi), -Math.cos(c.psi)], hz, hy, col, d: Math.hypot(eye.x - c.x, eye.z - c.z) }; } }
    if (best) { const { c, f, hz, hy, col, d } = best; this.his = frame(c.x - f[0] * hz, c.y + hy, c.z - f[1] * hz, c.psi, c.pitch ?? 0, 0); this.hisK = 2 * L.lamp * (1 - smooth(150, 200, d)) * (c.hit ? .7 : 1) * this.dimK * (c.dir > 0 ? (this.tr.ahead(car.s, c.s) < 0 ? .35 : .8) * (1 - smooth(80, 110, d)) : 1); this.hisC = col; } else this.hisK = 0;
    /* 맞은편 불빛이 차 안을 훑고 지나간다 */
    let fl = 0, lum = 0; const from = (X, Y, Z, k) => { const v = this.vec ??= new T.Vector3(); v.set(X - eye.x, Y - eye.y, Z - eye.z).normalize(); const g = k * smooth(-.15, .45, v.x * S - v.z * K) * (1 - smooth(.55, .86, v.y)); /* 앞유리로 드는 빛만. 지붕 위로 넘어가면 사라진다 */ if (g > fl) { fl = g; this.from.copy(v); } return g; };
    this.posts.forEach((p, i) => { const X = p.x - eye.x, Z = p.z - eye.z, d2 = X * X + Z * Z, far = p.far ?? 2500, soft = p.soft ?? 120; let see = 1; if (p.dx !== undefined) { /* 조명탑은 비추는 쪽에서만 눈부시다 */ see = smooth(-.25, .55, -(X * p.dx + Z * p.dz) / Math.sqrt(d2 + 1)); const m = (.10 + .90 * see) * (L.pool ?? 1), k = this.see.length * 4 + i; B.setXYZW(k, p.c[0] * m, p.c[1] * m, p.c[2] * m, p.w); } if (d2 < far) from(p.x, p.y, p.z, see * (p.k ?? .30) * (L.pool ?? 1) * soft / (d2 + soft) * (1 - smooth(far * .48, far, d2))); });
    best = near1; if (best && best.face > 0) { const { c, d, h, f, hz, hy } = best; lum = from(c.x - f[0] * hz, c.y + hy, c.z - f[1] * hz, h * 150 / (d * d + 60)); } this.flash = fl; this.glare = lum;
  }
  /* 그리는 눈마다 : 표를 그 눈에 맞춘다. 거울에서는 내 앞등이 닿지 않고, 내 뒷등이 길을 붉게 비춘다 */
  view(cam, mirror = false) { const M = cam.matrixWorld.elements, k = U.uLK.value; U.uLW.value.set(M); k[0] = mirror ? 0 : this.L.lamp * this.on; k[1] = this.hb; if (mirror) { k[2] = this.L.lamp * (this.stop ? .030 : .008); k[3] = 1; U.uLT.value.set([1, .05, .03]); mul(U.uLO.value, this.back, M); } else { mul(U.uLC.value, this.mine, M); k[2] = this.hisK; k[3] = 0; if (this.hisK > 0) { U.uLT.value.set(this.hisC); mul(U.uLO.value, this.his, M); } } }
  size(px) { for (const o of [this.stars, this.dots]) if (o) o.material.uniforms.uR.value = Math.max(.9, px); }
}
/* 자리와 방향에서 표를 만든다. pitch 는 앞이 들린 각, roll 은 오른쪽이 내려간 각 */
function frame(x, y, z, psi, pitch, roll) { const S = Math.sin(psi), K = Math.cos(psi), cp = Math.cos(pitch), sp = Math.sin(pitch), f = [S * cp, sp, -K * cp], r0 = [K, 0, S], u0 = [-S * sp, cp, K * sp], c = Math.cos(roll), s = Math.sin(roll), r = r0.map((v, i) => v * c - u0[i] * s), u = u0.map((v, i) => v * c + r0[i] * s), o = [x, y, z], d = a => -(a[0] * o[0] + a[1] * o[1] + a[2] * o[2]); return [r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, d(r), d(u), d(f), 1]; }
function mul(out, A, B) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += A[k * 4 + r] * B[c * 4 + k]; out[c * 4 + r] = v; } }
