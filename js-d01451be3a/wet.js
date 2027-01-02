/* 날씨. 비 오는 날의 빛(DULL)과 젖은 길의 비침. 맑은 날에는 WX.rain 이 거짓이고 아무것도 그림에 끼어들지 않는다 */
import * as T from 'three';
/* ss = 지금 그리는 것이 앞 화면인가(거울이면 0), pv0·pv1 = 바로 앞 장을 4분의 1, 8분의 1로 줄여 둔 그림(post.js 가 번짐을 만들려고 이미 줄여 둔 것) */
/* dim = 해 질 녘이면 'dusk', 밤이면 'night', 낮이면 빈 값. 안개 낀 새벽이면 'dawn'. flat = 또렷한 그림자가 없는 때(비, 해 질 녘, 밤) */
export const WX = { rain: false, dim: '', flat: false, haze: null, mid: null, u: { uSS: { value: 0 }, uPv0: { value: null }, uPv1: { value: null }, uPM: { value: new T.Matrix4() }, uRt: { value: 0 } } };
/* 구름이 해를 가린 빛. 해의 방향은 거의 머리 위로 두어 나무 바로 밑만 어두워진다 */
export const DULL = { photo: false, rain: true, sunDir: new T.Vector3(.05, .997, .055).normalize(), sunCol: [.92, .97, 1.03], sunPow: 1.15, skyAmb: [.86, .92, 1.0], amb: 1.25, top: [.46, .50, .55], mid: [.76, .80, .84], cloud: [.30, .66], cloudDark: [.42, .455, .50], cloudLit: [.84, .875, .91], cloudMax: .9, haze: [.64, .675, .715], hazeSun: [.64, .675, .715], punch: [1.16, 1.12], density: .00115, ground: [.085, .088, .070], glare: .02 };

WX.haze = DULL.haze; WX.mid = DULL.mid;

/* ---- 젖은 길 ---- 물막(gFm)과 고인 물(gPu)을 정하고, 앞 장의 그림을 거꾸로 비춘다 */
export const WETFP = 'float gPu,gFm; uniform sampler2D uPv0,uPv1; uniform mat4 uPM; uniform float uSS,uRt;';
/* 바퀴가 지나 조금 꺼진 자리와 길 가장자리에 물이 고인다. R = (옆, 앞뒤), X = 가운데에서 떨어진 거리, tr = 바퀴 자국 */
/* edge = 가장자리에 물이 고이기 시작하고 다 고이는 자리, more = 더 손볼 것 */
export const wetFm = (edge = [3.5, 4.7], more = '') => `{ float pn=texture2D(uN,R*vec2(.13,.027)+.5).g*.62+texture2D(uN,R*vec2(.37,.11)+.2).b*.30; gPu=smoothstep(.55,.67,pn+.10*tr+.20*smoothstep(${edge.map(v => v.toFixed(2)).join(',')},X)); ${more} gFm=clamp(.55+.5*(b.g-.3)+.25*tr,0.,1.); diffuseColor.rgb*=mix(.54,.32,gPu)*mix(1.,.86,gFm); }`;
/* 비탈에서는 물이 고이지 않고 흘러내린다 */
export const RUNOFF = (a = .030, b = .075) => `{ vec3 gw=(vec4(vNormal,0.)*viewMatrix).xyz; gPu*=1.-.85*smoothstep(${a.toFixed(3)},${b.toFixed(3)},length(gw.xz)/max(abs(gw.y),.1)); }`;
/* slope = 길이 기울었으면 그 면에 대고 비춘다(산길과 서킷). fast = 빨리 달릴 때 물결이 낱낱이 보이지 않게 뭉갠다(서킷). film = 얇은 물막이 비추는 몫 [바탕, 물막 짙기에 따라] */
export const wetOut = ({ slope = false, fast = false, film = [.66, .20] } = {}) => `{ vec3 V=normalize(vViewPosition), up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), nU=${slope ? 'normalize(vNormal)' : 'up'}; ${slope ? 'nU*=dot(nU,up)<0.?-1.:1.;' : ''} vec3 fw=-V-nU*dot(-V,nU); fw=normalize(fw); vec3 sd=cross(fw,nU); float D=length(vViewPosition), nr=1.-smoothstep(8.,46.,D);
  /* 굵은 아스팔트 알갱이가 물막 위로 나와 비침이 위아래로 늘어진다. 고인 물은 잔잔하고, 빗방울이 떨어져 잘게 떤다 */
  vec2 w1=texture2D(uN,vRd*.9+uRt*vec2(.31,.17)).rg-.5, w2=texture2D(uN,vRd*2.7-uRt*vec2(.23,.41)).gb-.5; float ru=mix(.085,.013,gPu)${fast ? '*(1.-.55*smoothstep(.20,.58,uMv))' : ''}; vec2 nq=(w1*.35+w2*.65)*ru*(.35+.65*nr); vec3 N=normalize(nU+sd*nq.x*.5+fw*nq.y);
  vec3 rf=reflect(-V,N); float c=clamp(dot(V,N),0.,1.), F=(.02+.98*pow(1.-c,5.))*mix(${film.map(v => v.toFixed(2)).join('+')}*gFm,.97,gPu); rf=normalize(rf+nU*max(0.,.02-dot(rf,nU)));
  float hy=clamp(dot(rf,up),0.,1.); vec3 sky=mix(vec3(HAZE),vec3(MIDC),smoothstep(.02,.45,hy)), got=vec3(0.); float gw=0.;
  if(uSS>.5){ vec3 P=-vViewPosition; for(int i=0;i<3;i++){ float k=(float(i)-1.)*mix(.050,.010,gPu); vec3 r=normalize(rf+nU*k); vec4 q=uPM*vec4(P+r*(14.+D*.9),1.); vec2 u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(1.),vec2(.97),u); vec4 s=mix(texture2D(uPv1,u),texture2D(uPv0,u),gPu); float a=smoothstep(.60,.97,s.a)*e.x*e.y*step(.01,q.w); got+=min(s.rgb,vec3(7.))*a; gw+=a; } }
${WX.dim ? ' /* 어두운 길에서는 등불의 비침이 길게 늘어져 눈에 띈다 */ got+=max(got-.8*gw,0.)*2.4;' : ''}
  vec3 rl=mix(sky*mix(.62,1.,smoothstep(.0,.3,hy)),got/max(gw,.001),clamp(gw/1.5,0.,1.)); float sm=texture2D(uSh,(vW.xz-uAr.xy)/uAr.z+.5).r; rl*=mix(.55,1.,max(sm,gw/3.))*mix(.66,1.,uSS);
  /* 빗방울이 튀는 잔 반짝임 */
  vec2 cq=vRd*vec2(11.,7.), cl=floor(cq); float cr=1.-smoothstep(.10,.34,length((fract(cq)-.5)*vec2(1.,1.3))); float tk=floor(uRt*13.+hs(cl)*7.), sp=step(.965,hs(cl+mod(tk,61.)*vec2(3.1,7.7)))*(1.-smoothstep(14.,38.,D))*smoothstep(4.,7.,D);
  outgoingLight=outgoingLight*(1.-F)+rl*F+vec3(HAZE)*sp*cr*.22; }`.replaceAll('HAZE', WX.haze.map(v => v.toFixed(5)).join(',')).replaceAll('MIDC', WX.mid.map(v => v.toFixed(5)).join(','));
