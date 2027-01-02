/* 차 안. 원점 = 운전자의 눈, 앞 = -z, 오른쪽 = +x, 단위 m. 차의 가운데는 x = MID */
import * as T from 'three';
import { lerp, clamp, smooth, loft, rbox, rrect, merge, at, leather, bumpMap, paint, perlin, tint } from './kit.js';
import { cockpit, tail, SEAT } from './cockpit.js';
import { WX } from './wet.js';
import { WP } from './wipe.js';
export const MID = .36, EYE = 1.17;       // 세단의 눈높이(땅에서). 경주차는 cockpit.js의 SEAT
export const WHEEL = { y: -.278, z: -.565, r: .183, lean: -25 * Math.PI / 180 };

/* race 가 참이면 경주차. 거울, 앞유리, 햇빛, 재질 묶기는 함께 쓴다 */
export function makeCabin(env, look, race = false) {
  const S = new T.Scene(), rear = new T.Group(), M = {}; S.environment = env; const dome = new T.HemisphereLight(new T.Color(.80, .88, 1), new T.Color(.55, .50, .42), look.dome ?? .62); dome.layers.enableAll(); S.add(dome);
  const grain = leather(), fine = leather(256, 40, 9);
  const weave = bumpMap(128, 1.5, (u, v) => .5 + .25 * Math.sin(u * 32 * 6.2832) * (Math.sin(v * 32 * 6.2832) > 0 ? 1 : -1) + .2 * perlin(u * 32, v * 32, 32));
  const brushed = bumpMap(256, .5, (u, v) => .5 + .5 * perlin(u * 3, v * 128, 128));
  const nm = (t, k) => { const c = t.clone(); c.repeat.set(k, k); c.needsUpdate = true; return c; };
  const std = (color, roughness, o = {}) => new T.MeshStandardMaterial({ color, roughness, envMapIntensity: .55, ...o });
  M.pad = std(0x2a2a2d, .84, { normalMap: nm(grain, 34), normalScale: new T.Vector2(.5, .5), side: 2 });
  M.soft = std(0x303034, .8, { normalMap: nm(grain, 34), normalScale: new T.Vector2(.45, .45), side: 2 });
  M.hide = std(0x1f2022, .52, { normalMap: nm(fine, 26), normalScale: new T.Vector2(.35, .35), envMapIntensity: .8 });
  M.plastic = std(0x232427, .64); M.dark = std(0x08080a, .85); M.gloss = std(0x050507, .09, { envMapIntensity: .8 });
  M.metal = std(0xa4a7ab, .34, { metalness: 1, normalMap: nm(brushed, 6), normalScale: new T.Vector2(.25, .25), envMapIntensity: .9 });
  M.cloth = std(0x8d8981, .97, { normalMap: nm(weave, 22), normalScale: new T.Vector2(.6, .6), side: 2 });
  M.thread = std(0x8b8d92, .8); M.roof = M.cloth.clone(); M.roof.color.set(0x92979f); M.floor = std(0x1b1b1d, 1, { normalMap: nm(weave, 30), normalScale: new T.Vector2(.8, .8), side: 2 });
  M.body = new T.MeshPhysicalMaterial({ color: look.body ?? 0x2b3a4a, metalness: .55, roughness: .38, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.05, side: 2 });
  M.rubber = std(0x0b0b0c, .8);
  const add = (g, m, { cast = true, recv = true, to = S } = {}) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; to.add(o); return o; };

  /* ---- 함께 쓰는 도구 ---- */
  const X0 = -.475, X1 = 1.195, NX = 70;
  const sweep = (p, rise = .006, bow = .05) => Array.from({ length: NX + 1 }, (_, i) => { const x = lerp(X0, X1, i / NX), c = (x - MID) / .84; return p.map(([z, y]) => [x, y + rise * (1 - c * c), z + bow * c * c * (z < -1 ? 2.2 : .5)]); });
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d', { willReadFrequently: true }), t }; };
  const curve = (pts, n) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))).getPoints(n).map(p => p.toArray());
  const beam = (path, mat, w, d, o = {}) => { const rows = path.map(([x, y, z], i) => { const row = []; for (let j = 0; j <= 16; j++) { const b = j / 16 * Math.PI * 2, c = Math.cos(b), s = Math.sin(b), ww = (o.w ? o.w[i] : w) / 2; row.push([x + Math.sign(c) * Math.abs(c) ** .7 * ww, y + (o.flat ? Math.sign(s) * Math.abs(s) ** .7 * d / 2 : 0), z + (o.flat ? 0 : Math.sign(s) * Math.abs(s) ** .7 * d / 2)]); } return row; }); return add(loft(rows, { closed: true, flip: o.flip }), mat, o); };
  const pillar = s => { const X = x => MID + s * (MID - x); return curve([[X(-.515), -.26, -1.20], [X(-.485), -.10, -.965], [X(-.452), .05, -.735], [X(-.40), .185, -.50], [X(-.36), .25, -.34]], 24); };
  const col = new T.Group(), wheel = new T.Group(); col.position.set(0, race ? -.272 : WHEEL.y, WHEEL.z); col.rotation.x = WHEEL.lean; S.add(col); col.add(wheel);
  let dial, info, kind = null;

  /* ---- 뒷거울 ---- */
  const E = new T.Vector3(), mirrors = [];
  const glassMat = (rt, dim, edge, w, h, r) => new T.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform sampler2D t; void main(){ vec2 s=vec2(${w.toFixed(4)},${h.toFixed(4)}); vec2 u=vP/s+.5; vec3 c=texture2D(t,vec2(1.-u.x,u.y)).rgb*${dim}; vec2 q=abs(vP)-s*.5+${r.toFixed(4)}; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-${r.toFixed(4)}; c*=mix(.35,1.,smoothstep(0.,${edge},-d)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const mirror = (pos, target, w, h, r, px, dim, roll = 0) => {
    const p = new T.Vector3(...pos), n = E.clone().sub(p).normalize().add(new T.Vector3(...target).sub(p).normalize()).normalize();
    const g = new T.Group(); g.position.copy(p); g.up.set(Math.sin(roll), Math.cos(roll), 0); g.lookAt(p.clone().add(n)); S.add(g);
    const rt = new T.WebGLRenderTarget(px, Math.round(px * h / w), { type: T.HalfFloatType, samples: 4 });
    const glass = new T.Mesh(new T.ShapeGeometry(rrect(w, h, r), 12), glassMat(rt, dim, .0022, w, h, r)); glass.position.z = .0006; g.add(glass); g.updateMatrixWorld(true);
    const m = { g, rt, w, h, cam: new T.PerspectiveCamera(), base: new T.Matrix4() }; mirrors.push(m);
    /* 거울 속 눈의 자리에서 거울 테두리를 창 삼아 본다 */
    const o = new T.Vector3().setFromMatrixPosition(g.matrixWorld), N = new T.Vector3(0, 0, 1).transformDirection(g.matrixWorld), U = new T.Vector3(0, 1, 0).transformDirection(g.matrixWorld), Ex = E.clone().sub(N.clone().multiplyScalar(2 * E.clone().sub(o).dot(N)));
    const back = N.clone().negate(), R = new T.Vector3().crossVectors(U, back), pa = o.clone().addScaledVector(R, -w / 2).addScaledVector(U, -h / 2).sub(Ex), d = pa.dot(N);
    m.near = d; m.l = pa.dot(R); m.b = pa.dot(U); m.r = m.l + w; m.t = m.b + h; m.base.makeBasis(R, U, back).setPosition(Ex); m.cam.matrixAutoUpdate = false; return m;
  };
  const rv = mirror([.335, .083, -.56], [.345, .035, 1.6], .238, .062, .021, 960, '.80');
  if (race) { kind = cockpit({ S, M, add, std, cv, curve, sweep, pillar, col, wheel, rv, look, MID }); info = kind.info; } else {
    /* ---- 계기판 덮개 : 단면을 옆으로 이어 만든다 ---- */
    const prof = [[-1.25, -.232], [-1.12, -.214], [-.98, -.203], [-.88, -.199], [-.815, -.203], [-.782, -.214], [-.768, -.232], [-.764, -.252], [-.766, -.276]];

    add(loft(sweep(prof), { flip: true }), M.pad);
    /* 박음질 */
    { const n = 150, L = []; for (let i = 0; i < n; i++) { const x = lerp(X0 + .02, X1 - .02, i / n), c = (x - MID) / .84; L.push(at(new T.CapsuleGeometry(.0009, .0062, 2, 5), x, -.2035 + .006 * (1 - c * c), -.826 + .025 * c * c, 0, 0, Math.PI / 2)); } add(merge(L), M.thread, { cast: false }); }
    /* 바람 나오는 긴 틈과 금속 띠 */
    add(loft(sweep([[-.766, -.276], [-.80, -.278], [-.81, -.292], [-.80, -.306], [-.762, -.308]]), { flip: true }), M.dark);
    for (const y of [-.285, -.292, -.299]) add(loft(sweep([[-.775, y + .0012], [-.768, y], [-.775, y - .0012]]), { flip: true }), M.plastic);
    add(loft(sweep([[-.764, -.307], [-.7585, -.3085], [-.7575, -.314], [-.7585, -.3195], [-.764, -.321]]), { flip: true }), M.metal);
    add(loft(sweep([[-.764, -.321], [-.752, -.327], [-.738, -.345], [-.728, -.38], [-.726, -.43], [-.735, -.50], [-.76, -.60]]), { flip: true }), M.soft);
    for (const x of [-.30, -.06, .17, .55, .93]) add(at(rbox(.006, .027, .03, .002), x, -.292, -.782), M.plastic);

    /* ---- 화면 : 계기판과 가운데 화면이 한 판에 ---- */
    const scr = new T.Group(); scr.position.set(.140, -.217, -.742); scr.rotation.x = -.17; S.add(scr);
    const W = .606, H = .108;
    add(at(new T.ExtrudeGeometry(rrect(W, H, .012), { depth: .008, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 3, curveSegments: 8 }), 0, 0, -.010), M.gloss, { to: scr });
    add(at(new T.ExtrudeGeometry(rrect(W + .003, H + .003, .0135), { depth: .006, bevelEnabled: false, curveSegments: 8 }), 0, 0, -.0125), M.metal, { to: scr });
    dial = cv(1024, 352); info = cv(1024, 352);
    const face = (t, w, h, x) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, toneMapped: false, color: new T.Color(1, 1, 1).multiplyScalar(1.15 * (look.panel ?? 1)) })); m.position.set(x, 0, .0012); scr.add(m); return m; };
    face(dial.t, .282, .097, -.140); face(info.t, .262, .0901, .158);

    /* ---- 공조 단추 줄 ---- */
    for (const sx of [-1, 1]) { add(at(new T.CylinderGeometry(.0165, .0178, .022, 40), MID + sx * .115, -.356, -.722, Math.PI / 2 - .2), M.plastic); add(at(new T.TorusGeometry(.0168, .0013, 8, 40), MID + sx * .115, -.3538, -.7115, -.2), M.metal); add(at(rbox(.0016, .008, .001, .0004), MID + sx * .115, -.344, -.7085, -.2), M.thread); }
    add(at(rbox(.165, .021, .012, .004), MID, -.356, -.731, -.2), M.gloss);
    const btn = cv(660, 84); { const g = btn.g; g.fillStyle = '#000'; g.fillRect(0, 0, 660, 84); g.fillStyle = '#c9ced6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 34px "Pretendard","Malgun Gothic",sans-serif';['AUTO', 'A/C', '21.5°', '앞', '뒤'].forEach((s, i) => g.fillText(s, 66 + i * 132, 44)); g.fillStyle = '#3a3e45'; for (let i = 1; i < 5; i++) g.fillRect(132 * i - 1, 22, 2, 42); }
    { const m = new T.Mesh(new T.PlaneGeometry(.155, .0197), new T.MeshBasicMaterial({ map: btn.t, transparent: true, blending: T.AdditiveBlending, opacity: WX.dim === 'night' ? .30 : .55, toneMapped: false })); m.position.set(MID, -.3548, -.7243); m.rotation.x = -.2; S.add(m); }
    /* 왼쪽 전조등 단추 */
    add(at(rbox(.075, .03, .01, .004), -.33, -.36, -.729, -.2), M.gloss);

    /* ---- 대시보드 아래 : 핸들을 크게 꺾어 그림이 돌아가면 보인다. 무릎 덮개, 바닥, 가운데 콘솔, 발 페달 ---- */
    add(loft(sweep([[-.76, -.60], [-.775, -.622], [-.82, -.634], [-.98, -.640], [-1.22, -.66]]), { flip: true }), M.plastic);
    add(loft([X0 - .04, MID, X1 + .04].map(x => [[-1.24, -.60], [-1.22, -.74], [-1.13, -.86], [-.98, -.925], [-.6, -.94], [.6, -.94]].map(([z, y]) => [x, y, z]))), M.floor);
    add(at(rbox(.215, .42, .95, .03, 5), MID, -.735, -.30), M.soft); add(at(rbox(.165, .012, .36, .005), MID, -.523, -.52), M.gloss); add(at(rbox(.171, .010, .366, .006), MID, -.5245, -.52), M.metal);
    add(at(new T.CylinderGeometry(.021, .027, .018, 28), MID, -.510, -.50), M.metal); add(at(rbox(.040, .066, .050, .016, 6), MID, -.474, -.497, -.18), M.hide);
    add(at(rbox(.088, .052, .016, .008, 4), .015, -.775, -1.045, -.5), M.rubber); add(at(rbox(.016, .20, .016, .005), .015, -.69, -1.10, -.25), M.metal); add(at(rbox(.050, .155, .014, .008, 4), .135, -.80, -1.035, -.55), M.rubber);

    /* ---- 핸들 ---- */
    { const R = WHEEL.r, rows = [], n = 128, k = 20;
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, row = []; const grip = Math.exp(-(((a - .62) / .2) ** 2)) + Math.exp(-(((a - Math.PI + .62) / .2) ** 2)), rx = .0142 + .0022 * grip, rz = .0165 + .0015 * grip, rr = R - .0015 * grip;
        for (let j = 0; j <= k; j++) { const b = j / k * Math.PI * 2, q = rr + Math.cos(b) * rx; row.push([Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * rz]); } rows.push(row); }
      const g = loft(rows, { closed: true }); add(g, M.hide, { to: wheel });
      const L = []; for (let i = 0; i < 190; i++) { const a = i / 190 * Math.PI * 2, q = R - .0143; L.push(at(new T.CapsuleGeometry(.0006, .0034, 2, 4), Math.cos(a) * q, Math.sin(a) * q, .0036, 0, 0, a + .5)); } add(merge(L), M.thread, { to: wheel, cast: false });
      /* 살 : 좌우와 아래 */
      const spoke = (w0, w1, x0, x1, y0, y1) => { const rows = []; for (let i = 0; i <= 12; i++) { const t = i / 12, e = t * t * (3 - 2 * t), x = lerp(x0, x1, t), y = lerp(y0, y1, e), w = lerp(w0, w1, e), z = lerp(.016, .002, e), row = []; for (let j = 0; j <= 14; j++) { const b = j / 14 * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); row.push([x, y + Math.sign(c) * Math.abs(c) ** .6 * w / 2, z + Math.sign(s) * Math.abs(s) ** .6 * .0075]); } rows.push(row); } return loft(rows, { closed: true, flip: x1 < x0 }); };
      for (const s of [-1, 1]) { add(spoke(.062, .034, s * .055, s * (R - .008), -.002, .010), M.plastic, { to: wheel }); add(at(new T.ExtrudeGeometry(rrect(.050, .027, .0125), { depth: .003, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0016, bevelSegments: 4, curveSegments: 12 }), s * .096, .002, .0175, 0, s * .10), M.gloss, { to: wheel }); add(at(new T.TorusGeometry(.0085, .0011, 8, 28), s * .096, .002, .0232), M.metal, { to: wheel }); for (const d of [-1, 1]) add(at(rbox(.006, .0016, .001, .0005), s * .096 + d * .0175, .002, .0229), M.thread, { to: wheel, cast: false }); }
      { const g = spoke(.05, .032, .05, R - .008, 0, 0); g.rotateZ(-Math.PI / 2); add(g, M.metal, { to: wheel }); }
      /* 가운데 덮개 */
      const sh = new T.Shape(); { const n = 72; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = .62, x = Math.sign(c) * Math.abs(c) ** p * .060, y = Math.sign(s) * Math.abs(s) ** p * (s > 0 ? .030 : .040); sh[i ? 'lineTo' : 'moveTo'](x * (1 - .16 * (s < 0 ? -s : 0)), y); } }
      add(at(new T.ExtrudeGeometry(sh, { depth: .014, bevelEnabled: true, bevelSize: .010, bevelThickness: .012, bevelSegments: 7, curveSegments: 16 }), 0, 0, .004), M.hide, { to: wheel });
      add(at(new T.TorusGeometry(.0125, .0014, 10, 40), 0, .002, .0305), M.metal, { to: wheel }); add(at(new T.CylinderGeometry(.0118, .0118, .002, 32), 0, .002, .0302, Math.PI / 2), M.gloss, { to: wheel });
    }
    add(at(new T.CylinderGeometry(.045, .055, .12, 28), 0, 0, -.07, Math.PI / 2), M.plastic, { to: col });
    for (const s of [-1, 1]) { add(at(new T.CapsuleGeometry(.0068, .088, 4, 12), s * .098, .030, -.052, 0, 0, s * -1.28), M.plastic, { to: col }); add(at(new T.CapsuleGeometry(.0088, .022, 4, 12), s * .142, .043, -.052, 0, 0, s * -1.28), M.plastic, { to: col }); }

    /* ---- 앞유리 기둥, 천장 끝, 문 ---- */
    for (const s of [1, -1]) { beam(pillar(s), M.cloth, .074, .06, { w: Array.from({ length: 25 }, (_, i) => lerp(.082, .07, i / 24)) }); const q = pillar(s).map(([x, y, z]) => [x - s * .037, y + .002, z - .026]); beam(q, M.rubber, .012, .022); }
    add(loft([[-.44, .151, -.51], [-.1, .151, -.487], [MID, .150, -.478], [.82, .151, -.487], [1.16, .151, -.51]].map(([x, y, z]) => [[x, y + .012, z - .012], [x, y, z - .006], [x, y - .002, z + .012], [x, y + .012, z + .05], [x, y + .03, z + .2], [x, y + .045, z + .7]]), { flip: false }), M.roof);
    for (const x of [-.02, .74]) add(at(rbox(.40, .012, .15, .006), x, .190, -.385, .16), M.roof);      // 햇빛 가리개
    const door = s => { const X = x => MID + s * (MID - x); add(loft(Array.from({ length: 16 }, (_, i) => { const z = lerp(-1.02, .5, i / 15), t = smooth(-1.02, -.7, z), y = lerp(-.222, -.235, t); return [[X(-.56), y - .012, z], [X(-.545), y, z], [X(-.515), y - .002, z], [X(-.495), y - .018, z], [X(-.488), y - .06, z], [X(-.478), y - .12, z], [X(-.46), y - .2, z], [X(-.455), y - .4, z], [X(-.45), y - .72, z]]; }), { flip: s < 0 }), M.soft); };
    door(1); door(-1);

    /* ---- 보닛과 와이퍼 ---- */
    { const rows = []; for (let i = 0; i <= 40; i++) { const t = i / 40, z = lerp(-1.24, -2.42, t), row = []; for (let j = 0; j <= 48; j++) { const c = j / 24 - 1, a = Math.abs(c), x = MID + c * lerp(.83, .74, t * t); const crease = .010 * Math.exp(-(((a - .62) / .07) ** 2)) * (1 - t * .5) - .006 * smooth(.62, .3, a); row.push([x, -.243 - .035 * t - .115 * t ** 3.2 - .05 * a ** 3 + crease, z + .12 * a * a * t]); } rows.push(row); } add(loft(rows), M.body); }
    add(loft([0, 1].map(k => Array.from({ length: 31 }, (_, j) => { const c = j / 15 - 1; return [MID + c * .84, -.246 - .02 * c * c + k * .008, lerp(-1.27, -1.15, k) + .11 * c * c]; }))), M.rubber);
    /* 비가 오면 움직이는 와이퍼(rain.js)가 대신한다 */ if (!WX.rain) for (const w of WP) { /* 자리와 길이는 비 오는 날 움직이는 것과 같다(wipe.js) */ const l = w[3] - w[2], x = MID + w[0] + (w[2] + w[3]) / 2, r = w[4]; const g = new T.Group(); g.position.set(x, -.222, -1.222); g.rotation.set(-.55, 0, r); S.add(g); add(rbox(l, .007, .010, .003), M.rubber, { to: g, cast: false }); const arm = (w[2] + w[3]) / 2; add(at(rbox(.07, .008, .012, .002), 0, .008, .002), M.rubber, { to: g, cast: false }); add(at(rbox(arm, .006, .010, .002), -arm / 2, .006, .006), M.rubber, { to: g, cast: false }); }

    /* ---- 뒷거울 틀 ---- */
    add(at(new T.ExtrudeGeometry(rrect(.238, .062, .021), { depth: .010, bevelEnabled: true, bevelSize: .0042, bevelThickness: .0042, bevelSegments: 6, curveSegments: 14 }), 0, 0, -.0147), M.plastic, { to: rv.g });
    add(at(rbox(.15, .046, .03, .014, 5), 0, 0, -.026), M.plastic, { to: rv.g });
    add(at(rbox(.034, .030, .05, .010, 4), MID - .02, .172, -.575, .7), M.plastic); { const a = new T.Vector3(MID - .02, .168, -.58), b = new T.Vector3(.338, .09, -.592), g = new T.CylinderGeometry(.0085, .0085, a.distanceTo(b), 14); const o = add(g, M.plastic); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), a.clone().sub(b).normalize()); }
  }
  /* 문 거울 : 문 바깥으로 나와 있고, 창틀 아래 문짝에서 올라온 받침이 몸통을 잡는다 */
  const sv = mirror([-.700, -.150, -.93], [-1.45, -.20, 8], .168, .102, .030, 420, '.72');
  add(at(rbox(.202, .134, .098, .046, 7), 0, 0, -.053), M.body, { to: sv.g }); add(at(new T.ExtrudeGeometry(rrect(.177, .111, .034), { depth: .012, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 4, curveSegments: 12 }), 0, 0, -.0155), M.rubber, { to: sv.g }); { const path = curve([[-.690, -.178, -.985], [-.650, -.212, -.985], [-.606, -.243, -.980], [-.560, -.285, -.972]], 14), n = path.length - 1;
    add(loft(path.map((p, i) => { const t = i / n, q = path[Math.min(n, i + 1)], o = path[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]), nx = -(q[1] - o[1]) / l, ny = (q[0] - o[0]) / l, a = lerp(.016, .020, smooth(.3, 1, t)), b = lerp(.036, .060, smooth(.2, 1, t)); return Array.from({ length: 21 }, (_, j) => { const w = j / 20 * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), C = Math.sign(c) * Math.abs(c) ** .75 * a, D = Math.sign(s) * Math.abs(s) ** .75 * b; return [p[0] + nx * C, p[1] + ny * C, p[2] + D]; }); }), { closed: true, flip: true }), M.rubber); }

  /* ---- 뒷자리 : 거울에만 비친다 ---- */
  S.add(rear); const seat = std(0x2a2724, .7, { normalMap: nm(grain, 10), normalScale: new T.Vector2(.5, .5) });
  const R = (g, m) => add(g, m, { to: rear });
  if (race) tail({ M, R, MID }); else {
  for (const x of [0, .72]) { R(at(rbox(.27, .19, .11, .045, 5), x, -.06, .20, -.12), seat); R(at(rbox(.50, .5, .14, .06, 5), x, -.44, .24, -.2), seat); for (const d of [-.06, .06]) R(at(new T.CylinderGeometry(.006, .006, .1, 10), x + d, -.18, .21), M.metal); }
  for (const x of [0, .72]) R(at(rbox(.25, .15, .10, .04, 5), x, -.115, 1.12, -.15), seat);
  R(at(rbox(1.36, .5, .16, .07, 5), MID, -.45, 1.14, -.2), seat); R(at(rbox(1.3, .02, .5, .01), MID, -.20, 1.46), M.soft);
  }
  const rw = (y, z, hw) => [MID - hw, y, z], top = [.10, 1.20], bot = [-.19, 1.74];
  R(loft([[-.72, .0], [-.60, .012], [0, .035], [.60, .012], [.72, .0]].map(([dx, k]) => [[MID + dx, top[0] + k, top[1]], [MID + dx, top[0] + k + .01, top[1] - .08], [MID + dx, .18 + k, .8], [MID + dx, .22 + k, .2]])), race ? M.shell : M.cloth);
  for (const s of [-1, 1]) { R(loft([[top[1] - .25, .14, .66], [top[1], top[0] + .02, .60], [lerp(top[1], bot[1], .5), lerp(top[0], bot[0], .5), .66], [bot[1], bot[0], .70]].map(([z, y, hw]) => [[MID + s * (hw - .035), y, z], [MID + s * (hw + .03), y + .004, z - .03], [MID + s * (hw + .16), y + .01, z - .16]])), Object.assign((race ? M.shell : M.cloth).clone(), { side: 2 })); }
  /* 뒷유리 : 옅은 색과 열선 */
  { const g = loft([[MID - .6, MID + .6].map(x => [x, top[0] + .03, top[1]]), [MID - .7, MID + .7].map(x => [x, bot[0], bot[1]])]); const u = g.attributes.uv; u.setXY(0, 0, 0); u.setXY(1, 1, 0); u.setXY(2, 0, 1); u.setXY(3, 1, 1);
    const t = paint(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(10,16,18,.20)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(46,30,20,.62)'; c.lineWidth = 1.6; for (let i = 1; i < 13; i++) { c.beginPath(); c.moveTo(0, i * h / 13); c.lineTo(w, i * h / 13); c.stroke(); } }); R(g, new T.MeshBasicMaterial({ map: t, color: new T.Color(1, 1, 1).multiplyScalar(WX.dim === 'night' ? .05 : WX.dim ? .4 : 1), transparent: true, side: 2, depthWrite: false })).castShadow = false; }
  rear.traverse(o => o.layers.set(2));

  /* ---- 앞유리 : 거의 안 보이지만 위쪽의 옅은 띠와 대시보드가 비친 기운이 있다 ---- */
  { const rows = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return Array.from({ length: 25 }, (_, j) => { const c = j / 12 - 1; return [MID + c * lerp(.87, .76, t), lerp(-.236, .222, t) - .018 * c * c * t, lerp(-1.25, -.47, t) + lerp(.11, .04, t) * c * c]; }); }); const g = loft(rows), uv = g.attributes.uv; for (let i = 0; i < 14; i++) for (let j = 0; j < 25; j++) uv.setXY(i * 25 + j, j / 24, i / 13);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uSun: { value: look.glare ?? .03 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uSun; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){ float band=smoothstep(.80,1.,vU.y); vec3 c=mix(vec3(.55,.60,.66),vec3(.05,.10,.14),band); float a=uSun*(1.-vU.y)*(.6+.4*smoothstep(.2,.9,vU.x))+band*.42;
        vec2 g=vec2(vU.x*1.68,vU.y*.9)*150.; vec2 q=floor(g); float s=h(q); float d=length(fract(g)-.5-.3*(vec2(h(q+3.),h(q+7.))-.5)); a+=step(.985,s)*smoothstep(.16*h(q+1.),0.,d)*.10;
        vec2 f=vec2(vU.x-.5,vU.y-.97)*vec2(1.68,.9); float fr=step(.962,vU.y)+step(vU.y,.028); vec2 dg=fract(vec2(vU.x*1.68,vU.y*.9)*110.)-.5; float rim=smoothstep(.93,.965,vU.y); float dots=step(length(dg),.5*clamp(rim,0.,1.))*step(.05,rim); a=max(a,clamp(fr+dots,0.,1.)*.97); c=mix(c,vec3(.012),clamp(fr+dots,0.,1.));${look.tint ? ` c*=mix(${look.tint.toFixed(3)},1.,smoothstep(0.,.02,uSun-${(look.glare ?? .03).toFixed(4)})*(1.-band));` : ''} gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); const o = add(g, m, { cast: false, recv: false }); o.renderOrder = 5; }

  /* ---- 햇빛 : 지붕과 차 옆이 가린 나머지만 들어온다 ---- */
  const sun = new T.DirectionalLight(new T.Color(...look.sunCol), look.inSun ?? look.sunPow); sun.position.copy(look.sunDir).multiplyScalar(4).add(new T.Vector3(MID, -.2, -.6)); sun.target.position.set(MID, -.2, -.6); sun.castShadow = !WX.flat;
  Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: .5, far: 8 }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .004; sun.shadow.radius = 3; sun.layers.enableAll(); S.add(sun, sun.target);
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const roof = new T.Mesh(new T.BoxGeometry(1.5, .03, 2.1), ghost); roof.position.set(MID, .285, .60); roof.castShadow = true; S.add(roof);
  for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(.03, .6, .12), ghost); b.position.set(MID + s * .76, 0, .25); b.castShadow = true; S.add(b); }

  /* ---- 그리기 : 계기 ---- */
  const F = '"Pretendard","Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  function gauges(v) {
    const g = dial.g; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 352); g.lineCap = 'butt'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const A0 = Math.PI * .80, A1 = Math.PI * 2.20;
    const ring = (cx, max, step, sub, val, label, red) => {
      const cy = 186, r = 148; g.strokeStyle = '#3b424c'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, A0, A1); g.stroke();
      if (red) { g.strokeStyle = '#c8321f'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, r - 3, lerp(A0, A1, red / max), A1); g.stroke(); }
      for (let i = 0; i <= max / step * sub + 1e-6; i++) { const k = i / (max / step * sub), a = lerp(A0, A1, k), big = i % sub === 0, c = Math.cos(a), s = Math.sin(a); g.strokeStyle = big ? '#e8ebef' : '#7c8590'; g.lineWidth = big ? 4 : 2; g.beginPath(); g.moveTo(cx + c * (r - 2), cy + s * (r - 2)); g.lineTo(cx + c * (r - (big ? 18 : 11)), cy + s * (r - (big ? 18 : 11))); g.stroke(); if (big) { g.fillStyle = '#c3c9d1'; g.font = `600 23px ${F}`; g.fillText(label(i / sub * step), cx + c * (r - 38), cy + s * (r - 38)); } }
      const a = lerp(A0, A1, clamp(val / max)), c = Math.cos(a), s = Math.sin(a); g.strokeStyle = '#ff5a36'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx + c * 74, cy + s * 74); g.lineTo(cx + c * (r - 6), cy + s * (r - 6)); g.stroke(); };
    const [top, step, every, rev, red] = v.dial; ring(196, top, step, 2, v.kmh, x => x % every === 0 ? x : '', 0); ring(828, rev, 1, 4, v.rpm / 1000, x => x, red);
    g.fillStyle = '#fff'; g.font = `600 92px ${F}`; g.fillText(Math.round(v.kmh), 196, 184); g.font = `500 24px ${F}`; g.fillStyle = '#9aa3ae'; g.fillText('km/h', 196, 244);
    g.fillStyle = '#fff'; g.font = `600 84px ${F}`; g.fillText(v.gear, 828, 184); g.font = `500 22px ${F}`; g.fillStyle = '#9aa3ae'; g.fillText('x1000 rpm', 828, 244);
    g.fillStyle = '#c3c9d1'; g.font = `500 30px ${F}`; if (v.turn) { const n = v.turn, c = n.hurry ? '#f0a548' : '#e6eaef', x = n.right ? 1 : -1; g.fillStyle = c; g.font = `600 66px ${F}`; g.fillText(n.kmh, 512 - x * 24, 176); g.strokeStyle = c; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; g.beginPath(); const X = 512 + x * 46; g.moveTo(X - x * 10, 196); g.lineTo(X - x * 10, 168); g.quadraticCurveTo(X - x * 10, 154, X + x * 4, 154); g.lineTo(X + x * 22, 154); g.moveTo(X + x * 11, 142); g.lineTo(X + x * 23, 154); g.lineTo(X + x * 11, 166); g.stroke(); } else g.fillText(v.line1, 512, 190);
    g.fillStyle = '#7f8893'; g.font = `500 25px ${F}`; g.fillText(v.turn ? (v.turn.far > 5 ? `굽이까지 ${Math.round(v.turn.far / 10) * 10} m` : '굽이 안') : v.line2, 512, 232); g.fillText(v.line3, 512, 270);
    /* 자세 제어 등 : 차가 미끄러지는 동안 깜박인다. 이때는 더 꺾어도 더 돌지 않는다. 많이 꺾어도 핸들 살에 가리지 않는 속도계 안에 둔다 */
    if (v.esc && performance.now() % 330 < 210) { g.save(); g.translate(196, 302); g.strokeStyle = g.fillStyle = '#ffae3d'; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(-24, 2); g.lineTo(-24, -10); g.lineTo(-17, -13); g.lineTo(-10, -27); g.lineTo(10, -27); g.lineTo(17, -13); g.lineTo(24, -10); g.lineTo(24, 2); g.closePath(); g.stroke(); g.fillRect(-22, 3, 9, 7); g.fillRect(13, 3, 9, 7); for (const x of [-17, 17]) { g.beginPath(); g.moveTo(x, 17); g.bezierCurveTo(x - 12, 24, x + 12, 28, x, 36); g.stroke(); } g.restore(); }
    /* 전조등 표시 : 하향등은 초록, 자동 상향등이 켜지면 파랑 */
    if (v.lamp) for (const [x, hi] of v.lamp > 1 ? [[484, 0], [540, 1]] : [[512, 0]]) { g.save(); g.translate(x, 96); g.strokeStyle = g.fillStyle = hi ? '#4f8dff' : '#35c96b'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, -14); g.bezierCurveTo(20, -14, 20, 14, 2, 14); g.closePath(); g.stroke(); for (const y of [-11, -4, 3, 10]) { g.beginPath(); g.moveTo(-5, y); g.lineTo(-20, y + (hi ? 0 : 5)); g.stroke(); } g.restore(); }
    g.fillStyle = '#2f363f'; g.fillRect(412, 306, 200, 7); g.fillStyle = '#c3c9d1'; g.fillRect(412, 306, 200 * v.fuel, 7);
    dial.t.needsUpdate = true;
  }
  function nav(v) {
    const g = info.g; g.fillStyle = '#05070a'; g.fillRect(0, 0, 1024, 352); g.textAlign = 'left'; g.textBaseline = 'middle';
    /* 구간이나 한 바퀴를 마쳤을 때 : 잠깐 화면 가득 크게. 세단은 왼쪽 340점이 핸들 테두리에 가리므로 비워 둔다 */
    if (v.note) { const n = v.note, X = race ? 56 : 366, hue = n.good > 0 ? '#58d68d' : n.good < 0 ? '#f0a548' : '#c3c9d1'; g.fillStyle = '#9aa3ae'; g.font = `600 42px ${F}`; g.fillText(n.name, X + 4, 50); g.fillStyle = '#fff'; g.font = `600 136px ${F}`; g.fillText(n.big, X - 4, 148); g.fillStyle = hue; g.font = `600 74px ${F}`; g.fillText(n.side, X, 252); if (n.top) { g.textAlign = 'right'; g.font = `600 84px ${F}`; g.fillText(n.top, 984, 252); g.textAlign = 'left'; } g.fillStyle = '#c3c9d1'; g.font = `500 33px ${F}`; g.fillText(n.sub ?? '', X + 2, 318, 620); info.t.needsUpdate = true; return; }
    g.save(); g.beginPath(); g.rect(0, 0, 560, 352); g.clip(); g.fillStyle = v.mapBg; g.fillRect(0, 0, 560, 352); g.lineJoin = g.lineCap = 'round'; const P = v.map; for (const [w, c] of v.thin ? [[15, '#3d4854'], [9, '#a9b4c2']] : [[30, '#3d4854'], [20, '#8b98a8']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (v.loop) g.closePath(); g.stroke(); }
    if (v.line) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(...v.line[0]); g.lineTo(...v.line[1]); g.stroke(); }
    if (v.mate) { g.fillStyle = '#7cc4ff'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(...v.mate, 13, 0, 7); g.fill(); g.stroke(); }      // 내 기록 차
    g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.save(); g.translate(...v.here); g.rotate(v.head); g.beginPath(); g.moveTo(0, -24); g.lineTo(17, 18); g.lineTo(0, 8); g.lineTo(-17, 18); g.closePath(); g.fill(); g.stroke(); g.restore(); g.restore();
    /* 경주차 : 화면이 작으므로 이름과 시계를 빼고 랩만 크게 */
    if (race) { v.rows.forEach(([a, b, hot], i) => { const y = 66 + i * 110; g.textAlign = 'left'; g.font = `500 36px ${F}`; g.fillStyle = hot ? '#f0a548' : '#8b95a1'; g.fillText(a, 590, y - 26); g.textAlign = 'right'; g.font = `600 62px ${F}`; g.fillStyle = hot ? '#f0a548' : '#eef1f5'; g.fillText(b, 1000, y + 22); }); info.t.needsUpdate = true; return; }
    g.fillStyle = '#eef1f5'; g.font = `600 44px ${F}`; g.fillText(v.name, 604, 70); v.rows.forEach(([a, b, hot], i) => { g.font = `500 27px ${F}`; g.fillStyle = hot ? '#f0a548' : '#8b95a1'; g.fillText(a, 604, 150 + i * 62); g.font = `600 38px ${F}`; g.fillStyle = hot ? '#f0a548' : '#eef1f5'; g.textAlign = 'right'; g.fillText(b, 980, 150 + i * 62); g.textAlign = 'left'; }); g.font = `500 27px ${F}`; g.fillStyle = '#8b95a1'; g.textAlign = 'right'; g.fillText(v.clock, 980, 24); info.t.needsUpdate = true;
  }
  /* 문 거울에만 비치는 내 차의 옆면 */
  { const g = loft(Array.from({ length: 22 }, (_, i) => { const z = lerp(-.90, 3.3, i / 21), b = .035 * Math.sin(clamp((z + .55) / 3.85) * Math.PI) + (race ? .075 * Math.exp(-(((z - .95) / .48) ** 2)) : 0); return [[-.50 - b, -.16, z], [-.535 - b, -.215, z], [-.565 - b, -.24, z], [-.585 - b, -.36, z], [-.572 - b, -.50, z], [-.590 - b, -.62, z], [-.56 - b, -.90, z]]; })); const o = add(g, M.body, { cast: false, recv: false }); o.material = M.body; o.layers.set(3); const w = add(loft(Array.from({ length: 8 }, (_, i) => { const z = lerp(-.45, 2.3, i / 7), k = Math.sin(clamp((z + .6) / 3) * Math.PI); return [[-.50, -.17, z], [-.36 + .05 * (1 - k), .08 + .17 * k, z + .1]]; })), M.gloss, { cast: false, recv: false }); w.layers.set(3); }
  /* 움직이지 않는 것은 재질별로 하나로 묶어 그리는 횟수를 줄인다 */
  { S.updateMatrixWorld(true); const G = new Map(); S.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.material.isShaderMaterial || o.material.transparent || o.material.colorWrite === false || (o.material.map && !o.material.userData.join)) return; for (let p = o; p; p = p.parent) if (p === wheel) return; const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask].join(); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); });
    for (const L of G.values()) { if (L.length < 2) continue; const g = merge(L.map(o => { const q = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!o.material.vertexColors) delete q.attributes.color; return q; })), a = L[0], m = new T.Mesh(g, a.material); m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.layers.mask = a.layers.mask; S.add(m); for (const o of L) o.removeFromParent(); }
    const W = new Map(); wheel.updateMatrixWorld(true); const inv = wheel.matrixWorld.clone().invert(); wheel.traverse(o => { if (o.isMesh) { const k = o.material.uuid + o.castShadow; W.has(k) ? W.get(k).push(o) : W.set(k, [o]); } }); for (const L of W.values()) { const g = merge(L.map(o => o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)))), m = new T.Mesh(g, L[0].material); m.castShadow = L[0].castShadow; m.receiveShadow = true; for (const o of L) o.removeFromParent(); wheel.add(m); } }
  /* 밤 : 계기판과 화면에서 새어 나온 빛이 핸들과 대시보드에 옅게 묻는다 */
  if (WX.dim) { const k = WX.dim === 'night' ? 1 : .6; for (const [x, c, p] of [[.0, [.72, .84, 1], .010], [.30, [.60, .78, 1], .007]]) { const l = new T.PointLight(new T.Color(...c), p * k, 1.5, 1.6); l.position.set(x, -.150, -.775); S.add(l); } /* 까만 유리에는 뒤쪽 노을이 아니라 어두운 뒷자리가 비친다 */ for (const [m, k] of [[M.gloss, .12], [M.carbon, .25]]) if (m) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n radiance*=${k.toFixed(2)}; iblIrradiance*=.4;`); }; m.customProgramCacheKey = () => 'glossDim' + k; } }
  const veil = S.children.find(o => o.material?.uniforms?.uSun)?.material.uniforms.uSun, VEIL = veil?.value ?? 0;
  const SUN = sun.intensity, DOME = dome.intensity; const light = k => { sun.intensity = SUN * lerp(.06, 1, k * k); dome.intensity = DOME * lerp(.55, 1, k); S.environmentIntensity = lerp(.20, .34, k); };
  return { scene: S, eye: race ? SEAT : EYE, wheel, mirrors, gauges: kind?.gauges ?? gauges, nav, rear, sun, M, light, /* 맞은편 불빛이 앞유리에 번져 뿌예진다 */ dazzle: k => { if (veil) veil.value = VEIL + k; } };
}
