/* 서킷의 아스팔트, 연석, 잔디와 자갈. 결은 국도와 같은 실물 사진 */
import * as T from 'three';
import { PH } from './photo.js';
import { inject, LINE } from './land.js';
import { WX, WETFP, wetFm, wetOut, RUNOFF, DULL } from './wet.js';
/* 비 : 트랙은 국도와 같은 물막을 쓴다. 차들이 달리는 선은 바퀴가 물을 밀어내 어둡고, 그 밖은 길을 따라 결을 이루며 번들거린다 */
/* rd = (옆 자리, 길을 따라간 거리), rl = (달리는 선, 제동하는 곳 0~1) */
export const trackMat = (sh, L) => inject(new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .55 }), sh, { tex: { uR: PH.road }, vp: 'attribute vec2 rd,rl; varying vec2 vRd,vRl;', vm: 'vRd=rd; vRl=rl;', ...(WX.rain ? { uni: WX.u, fo: wetOut({ slope: true, fast: true, film: [.40, .30] }) } : {}), fp: `varying vec2 vRd,vRl; vec3 gTs; float gNr; ${LINE} ${WX.rain ? WETFP : ''}`, fm: `
  vec2 R=vRd; float X=abs(R.x), w=max(fwidth(R.x),.0008), wy=max(fwidth(R.y),.001), D=length(vViewPosition), near=1.-smoothstep(4.,34.,D);
  /* 빨리 달리면 알갱이는 낱낱이 보이지 않고 나아가는 쪽으로 길게 흐른다 */
  float mv=smoothstep(.20,.58,uMv), ms=mv*(1.-smoothstep(20.,60.,D));
  vec4 a=texture2D(uN,R*vec2(.021,.009)), b=texture2D(uN,R*.17,mv*1.5), c=texture2D(uN,R*1.7,mv*4.); vec3 p1=texture2D(uR,R*vec2(1.15,.43),mv*4.).rgb, p2=texture2D(uR,vec2(R.y,-R.x)*vec2(.41,.15)+.3,mv*4.5).rgb; p1=mix(p1,texture2D(uR,R*vec2(1.15,.005)+.17).rgb,ms*.35); gTs=p1; gNr=near*(1.-.85*mv);
  float gr=pow(p1.r*2.55,1.7)*mix(1.,pow(p2.r*2.55,1.5),.5); float g=mix(1.,gr,.80)*(1.+.26*(a.r-.5)+.20*(b.g-.5));
  /* 세 줄로 나눠 깐 자리마다 빛깔이 조금 다르다 */
  float bd=floor((R.x+6.)/4.); g*=1.+.07*(hs(vec2(bd,floor(R.y/310.)))-.5); float seam=ln(X,2.,.014,w)*(.5+.6*a.g);
  float off=R.x-vRl.x, rub=exp(-pow(off/1.35,2.)), wd=exp(-pow((abs(off)-.78)/.34,2.)), st=texture2D(uN,vec2(R.x*.9,R.y*.0035)).b; rub=clamp(rub*.6+wd*.55,0.,1.)*(.55+.45*vRl.y)*(.62+.7*st);
  /* 타이어 자국 */
  float sk=0.; for(int i=0;i<4;i++){ float fi=float(i), P=46.+fi*9., q=R.y/P+fi*.37, sg=floor(q), yy=fract(q), h1=hs(vec2(sg,fi+3.)), h2=hs(vec2(sg,fi+17.)); float cx=vRl.x+(h1-.5)*4.2+(yy-.5)*(h2-.5)*3.; float on=step(.94-.72*vRl.y,h1)*(.45+.55*vRl.y)*smoothstep(.04,.30,yy)*smoothstep(1.,.62,yy); sk+=on*(ln(R.x,cx-.78,.095,w)+ln(R.x,cx+.78,.095,w)*step(.3,h2))*(.35+.55*st+.3*b.b); } sk=min(sk,1.);
  float cn=texture2D(uN,R*vec2(.043,.019)+.31).r-.5+.05*(c.g-.5), cw=max(fwidth(cn),.0006), ck=clamp((.0022-abs(cn))/cw+.5,0.,1.)*min(1.,.0044/cw)*smoothstep(.60,.74,texture2D(uN,R*.0071+.6).g)*(1.-.6*mv);
  float ty=mod(R.y,97.)-48.; float tc=ln(ty,0.,.016,wy)*.7; float tar=clamp(max(ck,max(seam*.75,tc)),0.,1.); g*=1.-.55*tar;
  vec3 col=vec3(.118,.1155,.110)*g; float mar=smoothstep(2.3,4.4,abs(off))*(.35+.65*b.r); col*=1.+.16*mar; col=mix(col,vec3(.030,.030,.031)*(.55+.55*gr),rub*.66); col=mix(col,vec3(.020)*(.6+.5*gr),sk*.62);
  float dust=smoothstep(5.3,6.1,X+.6*(b.g-.5)+.3*(c.g-.5)); col=mix(col,vec3(.19,.165,.12)*(.5+.8*c.b)*mix(1.,gr,.5),dust*.38);
  float wear=clamp(1.06-.34*smoothstep(.52,.80,b.g)-.40*(1.3-gr)*near-.55*rub-.35*sk,.08,1.)*(1.-.7*tar); float wh=ln(X,5.80,.075,w);
  /* 출발선과 출발 자리 */
  float t=R.y>${(L / 2).toFixed(1)}?${L.toFixed(3)}-R.y:-R.y; float id=floor((t-2.5)/8.), y=(t-2.5)-id*8., sx=mod(id,2.)<.5?-2.7:2.7, dx=abs(R.x-sx); float on=step(0.,id)*step(id,19.5); float slot=on*max(ln(y,.06,.055,wy)*step(dx,1.30),ln(dx,1.25,.05,w)*step(y,.95)*step(0.,y)); float sf=ln(t,0.,.30,wy)*step(X,5.72);
  float pw=max(wh,max(slot,sf)); col=mix(col,vec3(.58,.58,.56)*(.72+.34*gr),pw*wear*.95); diffuseColor.rgb=col; ${WX.rain ? 'float tr=.55-1.1*rub;' + wetFm([4.3, 6.1], RUNOFF(.05, .11) + ' gFm=clamp(gFm*(.45+1.1*st)*(1.-.80*rub)-.9*pw*wear,-1.,1.);') : ''}${WX.dim && WX.rain ? 'gLm=mix(.25,.07,gPu);' : ''}`,
  fr: 'roughnessFactor=clamp(.93-.22*rub-.20*sk-.12*pw*wear-.22*tar+.10*(1.-gr),.42,.97);',
  fn: '{ vec3 up=normal; vec3 dx=normalize(dFdx(vViewPosition)), tx=normalize(cross(vec3(viewMatrix[1].xyz),up)+1e-4); tx=normalize(tx-up*dot(tx,up)); vec3 ty=cross(up,tx); vec2 q=(gTs.gb*2.-1.)*gNr*.5*(1.-.5*rub); normal=normalize(up+tx*q.x+ty*q.y); }' }, 'track2');
/* 젖은 피트 길과 안전지대 포장 : 하늘빛만 비춘다 */
const PAVEOUT = () => `{ float pv=smoothstep(.45,.55,vKd.z); if(pv>.01){ vec3 V=normalize(vViewPosition), n=normalize(vNormal); float q=texture2D(uN,vRd*vec2(.11,.03)).g, c=abs(dot(V,n)), F=(.02+.98*pow(1.-c,5.))*mix(.45,.9,smoothstep(.45,.62,q)); outgoingLight=mix(outgoingLight,mix(vec3(${WX.haze}),vec3(${WX.mid}),c)*.8,F*pv); } }`;
/* kd = (자갈, 거친 풀, 포장, 닳은 흙). pit = 피트 길의 줄 자리 */
export const fieldMat = (sh, L) => inject(new T.MeshLambertMaterial({ side: 2 }), sh, { tex: { uG: PH.grass, uD: PH.dry, uR: PH.road, uL: PH.leaf }, vp: 'attribute vec4 kd; attribute vec2 rd; varying vec4 vKd; varying vec2 vRd;', vm: 'vKd=kd; vRd=rd;', ...(WX.rain ? { fo: PAVEOUT() } : {}), fp: `varying vec4 vKd; varying vec2 vRd; ${LINE}`, fm: `
  float mv=smoothstep(.20,.58,uMv), B=mv*3.5; vec2 p=vW.xz; vec4 a=texture2D(uN,p*.0091), b=texture2D(uN,p*.071), c=texture2D(uN,p*.61,B); float D=length(vViewPosition), fr=smoothstep(18.,110.,D), X=abs(vRd.x), w=max(fwidth(vRd.x),.001);
  vec3 g1=texture2D(uG,p*.41,B).rgb, g2=texture2D(uG,p.yx*.083+.4,B*.5).rgb, d1=texture2D(uD,p*.43,B).rgb, d2=texture2D(uD,p.yx*.071+.2,B*.5).rgb;
  vec3 gs=mix(g1,g2,.35+.45*fr)*vec3(.50,.88,.56), ds=mix(d1,d2,.35+.45*fr)*vec3(.50,.47,.36); float dry=a.r*.55+b.r*.3+c.r*.15;
  float rg=smoothstep(.35,.65,vKd.y+.25*(b.g-.5)); vec3 mown=mix(gs*1.04,ds*.92,smoothstep(.50,.92,dry)*.75)*(.72+.34*b.g+.22*c.g); float sp=fract(X/5.2+.06); mown*=1.+.085*(smoothstep(.0,.06,sp)*smoothstep(.56,.50,sp)*2.-1.)*(1.-.4*fr);
  vec3 wild=mix(gs,ds,smoothstep(.36,.72,dry))*(.60+.5*b.g+.3*c.g); vec3 l1=texture2D(uL,p*.31,B).rgb; wild=mix(wild,l1*vec3(.25,.28,.24)*(.5+.6*b.g),smoothstep(1.2,1.9,vKd.y)*smoothstep(.35,.6,b.r*.6+a.g*.4)); vec3 col=mix(mown,wild,rg);
  float dt=smoothstep(.40,.75,vKd.w+.9*(b.b-.5)+.5*(c.g-.5)); col=mix(col,vec3(.185,.150,.100)*(.55+.55*c.b+.35*b.g),dt*.85);
  vec3 q1=texture2D(uR,p*.62,B).rgb, q2=texture2D(uR,p.yx*.171+.3,B*.7).rgb; float gr=pow(q1.r*2.55,1.7)*mix(1.,pow(q2.r*2.55,1.5),.5), rk=sin(vRd.x*7.+1.6*b.r+vRd.y*.04)*(1.-smoothstep(12.,60.,D));
  vec3 grav=vec3(.345,.300,.232)*(.45+.55*gr)*(.80+.40*b.g)*(1.+.10*rk); grav=mix(grav,grav*vec3(.80,.78,.74),smoothstep(.45,.75,a.g)); col=mix(col,grav,smoothstep(.42,.58,vKd.x+.35*(b.g-.5)+.16*(c.g-.5)));
  vec3 pave=vec3(.128,.126,.120)*mix(1.,gr,.75)*(.90+.25*a.r+.18*b.g); float s=vRd.y>${(L / 2).toFixed(1)}?vRd.y-${L.toFixed(2)}:vRd.y, in1=step(-128.,s)*step(s,222.); float ol=texture2D(uN,vec2(vRd.x*.3,vRd.y*.05)).g; pave*=1.-.22*smoothstep(.5,.8,ol); float ml=(ln(vRd.x,11.75,.06,w)+ln(vRd.x,19.5,.07,w))*in1+ln(vRd.x,7.2,.05,w)*(1.-in1)*.0; float bx=step(19.6,vRd.x)*step(vRd.x,25.6)*step(-104.,s)*step(s,100.)*ln(mod(s+104.,7.8),0.,.05,max(fwidth(vRd.y),.001)); pave=mix(pave,vec3(.52,.52,.50)*(.7+.35*gr),clamp(ml+bx*.8,0.,1.)*.85*(1.-.3*b.g));
  col=mix(col,pave,smoothstep(.45,.55,vKd.z)); diffuseColor.rgb=col${WX.rain ? '*mix(vec3(.74,.79,.76),vec3(.50),smoothstep(.45,.55,max(vKd.x,vKd.z)))' : ''};` }, 'field');
/* 연석 : 빨강과 흰색이 2m마다. 빠를수록 경계가 나아가는 만큼 번진다. 닳고 타이어가 묻은 자국 */
export const kerbMat = sh => inject(new T.MeshStandardMaterial({ roughness: .7, envMapIntensity: .5 }), sh, { tex: { uR: PH.road }, vp: 'attribute float kr; varying float vKr;', vm: 'vKr=kr;', fp: `varying float vKr; ${LINE}`, fm: `
  float kw=max(fwidth(vKr),max(.015,uMv*.9)), kq=clamp((.25-abs(fract(vKr/4.)-.5))*4./kw+.5,0.,1.); kq=mix(kq,.5,smoothstep(1.2,3.,kw)); diffuseColor.rgb=mix(vec3(.40,.014,.012),vec3(.60,.59,.565),1.-kq); float B=smoothstep(.20,.58,uMv)*3.5;
  vec2 p=vW.xz; float gr=pow(texture2D(uR,p*.9,B).r*2.55,1.6), n=texture2D(uN,p*.31).g, m=texture2D(uN,p*.045).r; diffuseColor.rgb*=.62+.45*gr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.052,.048)*(.6+.6*gr),clamp(.20+.9*smoothstep(.45,.78,n*.6+m*.5),0.,.72)); ${WX.rain ? 'diffuseColor.rgb*=.72;' : ''}`, fr: WX.rain ? 'roughnessFactor=.24;' : '' }, 'kerb');
