/* 실물을 찍은 재질(Poly Haven, CC0)을 불러온다. 만드는 법은 시험도구/사진재질/ */
import * as T from 'three';
export const PH = {};
const CUT = { cut: 1, clamp: 1 }, LIST = { oak: CUT, pine: CUT, ginkgo: CUT, bush: CUT, tuft: CUT, crop: CUT, road: { lin: 1, an: 16 }, grass: {}, dry: {}, leaf: {}, bark: {}, pinebark: {}, sky: { lin: 1, sky: 1 } };
export async function loadPhotos(tick = () => { }) {
  await Promise.all(Object.entries(LIST).map(async ([n, o]) => {
    const i = new Image(); i.src = new URL(`../img-6f659fc771/${n}.webp`, import.meta.url).href; await i.decode(); const t = new T.Texture(i);
    t.colorSpace = o.lin ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = o.an ?? (o.cut ? 2 : 8); t.premultiplyAlpha = !!o.cut;
    if (o.sky) { t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 1; } t.needsUpdate = true; PH[n] = t; tick();
  }));
}
export const COUNT = Object.keys(LIST).length;
/* 오려 낸 그림을 읽는 법 : 가장자리 색이 검게 번지지 않게 나눠 주고, 멀어져 작아져도 잎이 성기지 않게 투명도를 북돋운다 */
export const cutMap = (uv = 'vMapUv', px = 1024) => `{ vec4 t=texture2D(map,${uv}); vec2 q=fwidth(${uv})*${px.toFixed(1)}; float lod=max(0.,log2(max(q.x,q.y))); diffuseColor.rgb*=t.rgb/max(t.a,.02); diffuseColor.a*=clamp(t.a*(1.+lod*.28),0.,1.); }`;
/* 화면 점마다 다른 문턱값. 가까운 나무와 먼 나무를 자연스럽게 갈아 끼운다 */
export const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
