/* 비 오는 날의 앞유리 빗방울과 와이퍼, 떨어지는 빗줄기. 빛과 젖은 길은 wet.js, 미끄러움은 car.js 의 WETSEDAN, 소리는 sound.js.
   흐린 날은 또렷한 그림자가 없다. 그래서 그림자 그리기를 통째로 쉬고, 나무 밑과 처마 밑의 어둠은 그늘 지도로만 나타낸다. 아낀 만큼을 빗방울에 쓴다 */
import * as T from 'three';
import { lerp, clamp, smooth } from './math.js';
import { MID } from './cabin.js';
import { WX } from './wet.js';
import { LAMP } from './night.js';
import { KIT, LEN, half, angle } from './wipe.js';

/* ---- 앞유리 ---- X = 차 가운데에서 오른쪽으로, V = 유리를 따라 위로(m) */
const face = (X, V) => { const t = V / LEN, c = X / half(t); return [MID + X, lerp(-.236, .222, t) - .018 * c * c * t, lerp(-1.25, -.47, t) + lerp(.11, .04, t) * c * c]; };
const FACE = `vec3 face(vec2 g){ float t=g.y/${LEN}, c=g.x/mix(.87,.76,t); return vec3(${MID}+g.x,mix(-.236,.222,t)-.018*c*c*t,mix(-1.25,-.47,t)+mix(.11,.04,t)*c*c); }`;
const N1 = v => (+v).toFixed(4);
const H3 = 'vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }';
const glassMat = (u, { W, T: SWEEP }) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: u, vertexShader: 'attribute vec3 gv; varying vec3 vG; void main(){ vG=gv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vG; uniform sampler2D uPv0; uniform vec2 uPx,uLv; uniform vec4 uW; uniform float uFl,uGo,uRt; ${H3}
  /* 마지막으로 닦인 뒤 지난 시간과 그때까지 닦인 횟수 */
  void wipe(vec2 p, vec2 o, vec4 k, inout float age, inout float n, inout float rr){ vec2 d=p-o; float r=length(d), f=(atan(d.y,d.x)-k.z)/(k.w-k.z); if(r<k.x||r>k.y||f<0.||f>1.) return; float t1=${N1(SWEEP / 6.2831853)}*acos(1.-2.*f), t2=${N1(SWEEP)}-t1, t=uW.x; float a=t>t2?t-t2:t>t1?t-t1:t+uW.y-t2; if(a<age){ age=a; rr=r; n=uW.z*2.+(t>t2?2.:t>t1?1.:0.); } }
  /* 칸마다 방울 하나. o = (방울 안의 자리, 가운데에서 떨어진 정도, 진하기) */
  void drop(inout vec4 o, vec2 p, float s, float id0, float age, float life, float dens, float rm, float n, float px){ vec2 q=p/s, id=floor(q); vec3 h=h3(vec3(id+id0,n)), k=h3(vec3(id*1.7+id0+9.,n+3.)); float b=age-h.z*life; if(k.x>dens||b<0.) return; float r=rm*(.36+.64*k.y*k.y)*(1.+.8*exp(-b*13.)); vec2 d=fract(q)-.5-(h.xy-.5)*max(0.,1.-2.2*r); d.x*=1.+.3*(k.z-.5); d+=.10*r*sin(d.yx/r*3.+k.xy*6.); float l=length(d)/r, w=clamp(px/(s*r),.05,.9), a=1.-smoothstep(1.-w,1.+w,l); a*=min(1.,1.3/(1.+w)); if(a>o.w) o=vec4(d/r,l,a); }
  void main(){ vec2 p=vG.xy; float px=length(fwidth(p))*.62, age=60., n=0., rr=0.; if(vG.z<.5){ ${W.map(w => `wipe(p,vec2(${N1(w[0])},${N1(w[1])}),vec4(${w.slice(2).map(N1)}),age,n,rr);`).join(' ')} }
    vec4 o=vec4(0.); float life=mix(4.6,2.0,uGo); drop(o,p,.0062,0.,age,life,.60,.40,n,px); drop(o,p+.0031,.0150,40.,age,life*1.5,.52,.34,n,px);
    /* 흘러내리는 줄기. 빨리 달리면 바람에 밀려 위로 기어오른다 */
    if(age>1.5){ vec2 q=p/vec2(.021,.26); float c=floor(q.x), up=uFl<0.?-1.:1.; vec3 h=h3(vec3(c,3.,7.)); float y=q.y-(uGo*0.+uRt*0.)-h.y*7.-uFl*(.6+.8*h.z), row=floor(y); vec3 k=h3(vec3(c,row,11.)); float yy=fract(y), x=(fract(q.x)-.5-.16*sin(p.y*46.+h.x*30.)-.3*(k.x-.5))*.021; if(k.y<.46){ float hd=uFl>=0.?.78:.22, tl=(uFl>=0.?hd-yy:yy-hd), g=smoothstep(0.,.02,tl)*(1.-smoothstep(.12,.62,tl)), wd=.0016*(1.+.5*sin(yy*90.+k.z*9.)), a=(1.-smoothstep(wd-px*.5,wd+px*.8,abs(x)))*g*.85; if(a>o.w) o=vec4(x/wd*.8,0.,abs(x)/wd*.7,a); vec2 d=vec2(x,(yy-hd)*.26)/vec2(.0034,.0046); float l=length(d), w=clamp(px/.0034,.05,.9); a=1.-smoothstep(1.-w,1.+w,l); if(a>o.w) o=vec4(d,l,a); } }
    /* 날이 지나간 바로 뒤의 얇은 물막 */
    float film=rr>0.?exp(-age*7.)*(.35+.65*h3(vec3(floor(rr*420.),1.,2.)).x)*.20:0.; if(o.w+film<.004) discard;
    vec2 uv=gl_FragCoord.xy*uPx, e=vec2(o.x*uLv.x+o.y*uLv.y,o.y*uLv.x-o.x*uLv.y); vec4 s=texture2D(uPv0,clamp(uv-e*vec2(.06,.21)*(.5+.7*o.z*o.z),.004,.996)); vec3 hz=vec3(${WX.haze}), c=mix(hz*.55,min(s.rgb,vec3(6.)),smoothstep(.25,.8,s.a));
    c*=mix(1.06,.50,smoothstep(.55,1.05,o.z)*(.55+.45*smoothstep(-.5,.7,e.y))); c+=hz*.55*(1.-smoothstep(.05,.34,length(e-vec2(-.25,.42)))); float a=o.w*.93; gl_FragColor=vec4(mix(hz*.95,c,a/(a+film+.0001)),a+film*(1.-a));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const wiperMat = (u, [A, B = A]) => new T.ShaderMaterial({ side: 2, uniforms: u, vertexShader: `attribute vec4 wv; uniform vec2 uA; varying float vH; ${FACE} void main(){ float k=step(.5,wv.w), a=mix(uA.x,uA.y,k); vec2 o=mix(vec2(${N1(A[0])},${N1(A[1])}),vec2(${N1(B[0])},${N1(B[1])}),k), d=vec2(cos(a),sin(a)), g=o+d*wv.x+vec2(-d.y,d.x)*wv.y; vec3 p=face(g)+vec3(0.,.862,-.506)*wv.z; vH=wv.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying float vH; void main(){ gl_FragColor=vec4(mix(vec3(.010),vec3(.032,.034,.037),smoothstep(.006,.030,vH))${WX.dim === 'night' ? '*.10' : WX.dim ? '*.45' : ''},1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
/* 경주차의 와이퍼는 크고 빨라서 30장으로 그리면 한 장에 13도씩 건너뛴다. 지나온 쪽으로 옅게 번지게 해 이어 보이게 한다. bv = (축에서의 거리, 얼마나 뒤인가 0~1), uB = (지금 각, 조금 전 각) */
const smearMat = (u, [x, y]) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: u, vertexShader: `attribute vec2 bv; uniform vec2 uB; varying float vF,vW; ${FACE} void main(){ float a=mix(uB.x,uB.y,bv.y); vec3 p=face(vec2(${N1(x)},${N1(y)})+vec2(cos(a),sin(a))*bv.x)+vec3(0.,.862,-.506)*.012; vF=bv.y; vW=abs(uB.y-uB.x)*bv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying float vF,vW; void main(){ gl_FragColor=vec4(vec3(.016),.85*(1.-vF)*smoothstep(.012,.05,vW)*clamp(.05/max(vW,.001),.35,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
/* ---- 떨어지는 빗줄기 ---- 차 둘레의 상자 안을 되풀이해 채운다. 달리면 앞에서 눈으로 쏟아지는 것처럼 보인다 */
const BOX = [22, 11, 26];
const fallMat = u => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: WX.dim ? { ...u, ...LAMP.u } : u, vertexShader: `${WX.dim ? LAMP.glsl + ' varying vec3 vLit;' : ''} attribute vec3 iS; uniform vec3 uOf,uVr; uniform vec2 uPx; varying float vA; varying float vX; void main(){ vec3 B=vec3(${BOX}), q=mod(iS*B+uOf-cameraPosition,B)-B*.5, c=cameraPosition+q; vec4 a=viewMatrix*vec4(c,1.), b=viewMatrix*vec4(c-uVr*.020*(.7+.6*iS.x),1.); if(a.z>-.9||b.z>-.9){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 A=projectionMatrix*a, C=projectionMatrix*b; vec2 s=(C.xy/C.w-A.xy/A.w)/uPx, n=normalize(vec2(-s.y,s.x)+1e-5); float D=-a.z, w=max(.0016/D/uPx.x*1.6,.75); vec4 g=mix(A,C,position.y+.5); g.xy+=n*position.x*2.*w*uPx*g.w; gl_Position=g; vX=position.x*2.; ${WX.dim ? /* 전조등 빛줄기에 든 빗방울만 하얗게 드러난다 */ `vec3 lq=(uLC*vec4(a.xyz,1.)).xyz; vec3 lb=bmTap(lq+vec3(.67,0.,0.))+bmTap(lq-vec3(.67,0.,0.)); vLit=vec3(${WX.haze.map(v => (v * 1.5).toFixed(5))})+vec3(1.,.98,.94)*min(1.1,lb.r*uLK.x*.034);` : ''} vA=.46*clamp(.0016/D/uPx.x*1.6/w,.18,1.)*smoothstep(.9,2.4,D)*(1.-smoothstep(9.,13.,D)); }`,
  fragmentShader: `varying float vA,vX; ${WX.dim ? 'varying vec3 vLit;' : ''} void main(){ gl_FragColor=vec4(${WX.dim ? 'vLit' : 'vec3(.74,.78,.82)'},vA*(1.-vX*vX));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

/* ---- 마주 오는 차의 바퀴가 일으키는 물보라 ---- 차마다 뒷바퀴 둘에서 뿌옇게 피어 뒤로 흩어진다 */
const PUFF = 14, CARS = 6, mistMat = u => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: 2, uniforms: u, vertexShader: `attribute vec3 iM; uniform vec4 uC[${CARS}]; uniform vec3 uD[${CARS}]; uniform float uRt; varying vec2 vQ; varying float vA,vS; float r(float n){ return fract(sin(n*91.7)*4375.8); } void main(){ int i=int(iM.x+.5); vec4 C=uC[i]; vec3 D=uD[i]; float v=C.w, a=fract(uRt*1.5+iM.y/${PUFF}.), n=iM.y*7.+iM.x*31.+floor(uRt*1.5+iM.y/${PUFF}.)*13.; if(v<4.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec2 f=D.xy, s=vec2(-f.y,f.x); vec2 p=C.xz-f*(D.z*.62+a*v*.42)+s*((mod(iM.y,2.)-.5)*1.5+(r(n)-.5)*.5*(.3+a)); float R=.28+1.25*a+.3*r(n+1.); vec4 q=viewMatrix*vec4(p.x,C.y+.18+a*.75+.25*r(n+2.)*a,p.y,1.); q.xy+=position.xy*2.*R*vec2(1.,.72); gl_Position=projectionMatrix*q; vQ=position.xy*2.; vS=r(n+5.)*6.28; vA=smoothstep(4.,17.,v)*.34*smoothstep(0.,.07,a)*pow(1.-a,1.5)*smoothstep(1.2,4.5,-q.z); }`,
  fragmentShader: `varying vec2 vQ; varying float vA,vS; void main(){ float l=dot(vQ,vQ); float w=1.+.35*sin(atan(vQ.y,vQ.x)*3.+vS)*sqrt(l); float a=vA*pow(max(0.,1.-l*w),1.4); if(a<.003) discard; gl_FragColor=vec4(vec3(${WX.haze})*${WX.dim ? '1.5' : '.98'},a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

/* race = 경주차 : 큰 와이퍼 하나 */
export class Rain {
  constructor(race = false) {
    const kit = this.kit = KIT[race ? 'racer' : 'sedan'], WP = kit.W;
    const U = this.U = { uPv0: WX.u.uPv0, uRt: WX.u.uRt, uPx: { value: new T.Vector2(1, 1) }, uLv: { value: new T.Vector2(1, 0) }, uW: { value: new T.Vector4(0, 2, 0, 0) }, uFl: { value: 0 }, uGo: { value: 0 }, uA: { value: new T.Vector2(WP[0][4], WP.at(-1)[4]) }, uOf: { value: new T.Vector3() }, uVr: { value: new T.Vector3(0, -8.6, 0) }, uC: { value: Array.from({ length: CARS }, () => new T.Vector4()) }, uD: { value: Array.from({ length: CARS }, () => new T.Vector3()) } };
    /* 앞유리와 왼쪽 문 유리 */
    const P = [], G = [], I = [], grid = (a, b, f) => { const o = P.length / 3; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const [p, g] = f(i / a, j / b); /* 눈에서 보는 방향은 그대로 두고 조금 멀리 민다. 그래야 기둥과 와이퍼와 거울이 물방울을 가린다 */ P.push(...p.map(v => v * 1.10)); G.push(...g); } for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const k = o + i * (b + 1) + j; I.push(k, k + b + 1, k + 1, k + 1, k + b + 1, k + b + 2); } };
    grid(12, 22, (v, x) => { const V = v * LEN, X = (x * 2 - 1) * half(v); return [face(X, V), [X, V, 0]]; }); /* 문 유리는 앞 기둥 뒤에서 시작한다 */ const PZ = [[-.26, -1.20], [-.10, -.965], [.05, -.735], [.185, -.50], [.25, -.34]], pz = y => { let i = 0; while (i < 3 && y > PZ[i + 1][0]) i++; const [a, p] = PZ[i], [b, q] = PZ[i + 1]; return lerp(p, q, clamp((y - a) / (b - a))); }; grid(8, 10, (v, x) => { const y = lerp(-.245, .20, v), z = lerp(pz(y) + .085, .25, x); return [[lerp(-.525, -.405, v), y, z], [z * .8 + 4, y * 1.05 + .3, 1]]; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('gv', new T.Float32BufferAttribute(G, 3)); g.setIndex(I); this.glass = new T.Mesh(g, glassMat(U, kit)); this.glass.frustumCulled = false; this.glass.renderOrder = 4;
    /* 와이퍼 : 고무 날, 그것을 누르는 휜 등, 가운데 이음매, 팔. [축에서의 거리, 옆, 유리에서 뜬 높이, 몇째] */
    const Q = [], J = [], bar = (k, r0, r1, n, w, h, o2 = () => 0) => { const o = Q.length / 4; for (let i = 0; i <= n; i++) { const t = i / n, r = lerp(r0, r1, t); for (const [s, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) Q.push(r, s * w(t) / 2 + o2(t), h(t)[z], k); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = o + i * 4 + j, b = o + i * 4 + (j + 1) % 4; J.push(a, a + 4, b, b, a + 4, b + 4); } };
    if (race) { const [, , a, b] = WP[0], mid = (a + b) / 2; bar(0, a, b, 20, () => .007, () => [.001, .012]); bar(0, a + .004, b - .004, 20, t => .019 - .008 * Math.abs(t - .5) * 2, t => [.011, .021]); bar(0, mid - .05, mid + .05, 2, () => .030, () => [.018, .036]); bar(0, -.03, mid, 12, t => lerp(.036, .019, t), t => [lerp(.034, .024, t), lerp(.050, .036, t)], t => -.006 * Math.sin(Math.PI * clamp(t))); bar(0, -.01, mid - .02, 12, () => .0075, t => [lerp(.032, .026, t), lerp(.040, .033, t)], t => .030 * (1 - t) + .008); }
    else WP.forEach((w, k) => { const mid = (w[2] + w[3]) / 2; bar(k, w[2], w[3], 18, () => .006, () => [.001, .010]); bar(k, w[2] + .004, w[3] - .004, 18, t => .0135 - .006 * Math.abs(t - .5) ** 1.5 * 2.8, t => [.009, .016]); bar(k, mid - .035, mid + .035, 2, t => .022 - .006 * Math.abs(t - .5) * 2, t => [.014, .027]); /* 팔은 누웠을 때 날보다 조금 아래로 휘어 나온다 */ bar(k, -.02, mid, 12, t => lerp(.026, .011, t), t => [lerp(.028, .018, t), lerp(.038, .026, t)], t => -.009 * Math.sin(Math.PI * clamp(t))); });
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(Q.length / 4 * 3, 3)); h.setAttribute('wv', new T.Float32BufferAttribute(Q, 4)); h.setIndex(J); this.wiper = new T.Mesh(h, wiperMat(U, WP)); this.wiper.frustumCulled = false;
    if (race) { const [, , a, b] = WP[0], B = [], K = [], g = new T.BufferGeometry(); for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) B.push(lerp(a, b, i / 8), j / 6); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const o = i * 7 + j; K.push(o, o + 7, o + 1, o + 1, o + 7, o + 8); } g.setAttribute('position', new T.Float32BufferAttribute(B.length / 2 * 3, 3)); g.setAttribute('bv', new T.Float32BufferAttribute(B, 2)); g.setIndex(K); U.uB = { value: new T.Vector2(a, a) }; const m = new T.Mesh(g, smearMat(U, WP[0])); m.frustumCulled = false; m.renderOrder = 5; this.wiper.add(m); }
    const q = new T.PlaneGeometry(1, 1), f = new T.InstancedBufferGeometry(); f.index = q.index; f.attributes.position = q.attributes.position; const n = 1000, S = new Float32Array(n * 3); let s = 9; for (let i = 0; i < n * 3; i++) { s = s * 16807 % 2147483647; S[i] = s / 2147483647; } f.setAttribute('iS', new T.InstancedBufferAttribute(S, 3)); f.instanceCount = n; this.fall = new T.Mesh(f, fallMat(U)); this.fall.frustumCulled = false; this.fall.renderOrder = 12; this.fall.layers.set(5);      // 거울에는 그리지 않는다
    { const M = [], g = new T.InstancedBufferGeometry(); for (let i = 0; i < CARS; i++) for (let j = 0; j < PUFF; j++) M.push(i, j, 0); g.index = q.index; g.attributes.position = q.attributes.position; g.setAttribute('iM', new T.InstancedBufferAttribute(new Float32Array(M), 3)); g.instanceCount = CARS * PUFF; this.mist = new T.Mesh(g, mistMat(U)); this.mist.frustumCulled = false; this.mist.renderOrder = 11; this.mist.layers.set(5); this.mist.visible = false; }
    this.t = 0; this.k = 0; this.cue = 0;
  }
  /* 날의 자리. 빨리 달릴수록 쉬는 시간이 짧다 */
  step(dt, car, w = 1) {
    const U = this.U, { W: WP, T: SWEEP, rest } = this.kit, v = Math.abs(car.u), go = smooth(3, 24, v); WX.u.uRt.value = (WX.u.uRt.value + dt) % 600; this.cue = 0; const per = U.uW.value.y, t0 = this.t; this.t += dt; if (t0 < SWEEP / 2 && this.t >= SWEEP / 2) this.cue = 2; else if (t0 < SWEEP && this.t >= SWEEP) this.cue = 3;
    if (this.t >= per) { this.t %= per; this.k = (this.k + 1) % 500; this.cue = 1; U.uW.value.y = SWEEP + lerp(...rest, go); } U.uW.value.x = this.t; U.uW.value.z = this.k; U.uA.value.set(angle(WP[0], this.t, SWEEP), angle(WP.at(-1), this.t, SWEEP)); U.uB?.value.set(U.uA.value.x, angle(WP[0], Math.max(0, this.t - .022), SWEEP));
    U.uGo.value += (go - U.uGo.value) * Math.min(1, dt * 2); U.uFl.value += dt * lerp(-.16, .55, smooth(11, 23, v)); if (Math.abs(U.uFl.value) > 400) U.uFl.value = 0;
    const S = Math.sin(car.psi), K = Math.cos(car.psi), F = [1.3, -8.6, .8], o = U.uOf.value; o.set((o.x + F[0] * dt) % BOX[0], (o.y + F[1] * dt) % BOX[1], (o.z + F[2] * dt) % BOX[2]); U.uVr.value.set(F[0] - S * car.u, F[1], F[2] + K * car.u);
  }
  spray(cars) { const { uC, uD } = this.U; let any = false; cars.forEach((c, i) => { const v = c.live && !c.hit ? c.u : 0; any ||= v > 4; uC.value[i].set(c.x ?? 0, c.y ?? 0, c.z ?? 0, v); uD.value[i].set(Math.sin(c.psi ?? 0), -Math.cos(c.psi ?? 0), c.l); }); this.mist.visible = any; }
  /* 그리기 직전 : 앞 장의 그림과 화면 크기를 알려 준다 */
  frame(post, cam, tilt) { const r = post.rt, a = tilt * Math.PI / 180; WX.u.uPv0.value = post.b[0].texture; WX.u.uPv1.value = post.b[1].texture; WX.u.uPM.value.copy(cam.projectionMatrix); this.U.uPx.value.set(1 / r.width, 1 / r.height); this.U.uLv.value.set(Math.cos(a), Math.sin(a)); }
}
