'use strict';
// 心臟超音波探頭模擬器 V1.0：資料、幾何、著色器、3D、探頭操作。介面在 ui.js（先載入，宣告 $、$$、LS、UI）。
async function getBin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b; // 伺服器已經解過
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const V3 = THREE.Vector3, rad = (d) => d * Math.PI / 180;
const S = { win: 'plax', mode: 'slide', sx: 0, sz: 0, rot: 0, tilt: 0, rock: 0, depth: 160, gain: 1.25, bsh: 1, lsh: 0, tint: 0 };
const vis = { skin: 1, bone: 1, cart: 1, lungs: 0, vessels: 1, liver: 1, cut: 1, fan: 1 };
let META, HV, TV_, HF, WIN = {}, CH = {}, need3 = true, needU = true;

// ---------- CPU 取樣 ----------
function lab(vol, g, x, y, z) { const i = Math.floor((x - g.o[0]) / g.s), j = Math.floor((y - g.o[1]) / g.s), k = Math.floor((z - g.o[2]) / g.s); return (i < 0 || j < 0 || k < 0 || i >= g.n[0] || j >= g.n[1] || k >= g.n[2]) ? 0 : vol[i + g.n[0] * (j + g.n[1] * k)]; }
// V2.3 皮膚圖表：每個聲窗用自己的一張高度場。front＝前視 y(x,z)（胸骨旁）；side＝繞垂直軸 (cx,cy) 轉 phi 的側面圖表 v(u,z)（心尖；手臂不在裡面）。
// 圖表本地座標 (u,v,z)：w＝本地→世界 [x,y]、l＝世界→本地、wv＝向量轉世界。phi＝0 走恆等，胸骨旁和 V2.2 完全相同。沒有 skin2 的舊資料：side＝front。
function mkCh(s, hf) { const id = !s.phi, c = Math.cos(rad(s.phi || 0)), sn = Math.sin(rad(s.phi || 0)), cx = s.cx || 0, cy = s.cy === undefined ? -100 : s.cy;
  return { s, hf, id, phi: s.phi || 0, w: (u, v) => id ? [u, v] : [cx + u * c - (v - cy) * sn, cy + u * sn + (v - cy) * c], l: (x, y) => id ? [x, y] : [(x - cx) * c + (y - cy) * sn, -(x - cx) * sn + (y - cy) * c + cy], wv: (d) => id ? d.clone() : new V3(d.x * c - d.y * sn, d.x * sn + d.y * c, d.z) }; }
const SKIN_AZ = 62;   // 3D 皮膚：方位角（從正前方往病人左，繞 (0,-100) 的垂直軸）超過這個角度改畫側面圖表
function setCharts(hf, hf2) { HF = hf; CH.front = mkCh(META.skin, hf); CH.side = META.skin2 && hf2 ? mkCh(META.skin2, hf2) : CH.front; }
function skinY(x, z, ch) { ch = ch || CH.front; const s = ch.s, HF = ch.hf, fx = Math.min(s.nx - 1.001, Math.max(0, (x - s.x0) / s.s)), fz = Math.min(s.nz - 1.001, Math.max(0, (z - s.z0) / s.s)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; const h = (p, q) => HF[p + s.nx * q]; const v = [h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)]; if (v.some(t => t > 9000)) return Math.min(...v.map(t => t > 9000 ? 0 : t)); return v[0] * (1 - a) * (1 - b) + v[1] * a * (1 - b) + v[2] * (1 - a) * b + v[3] * a * b; }
function pathScore(O, T, cart) { const d = new V3().subVectors(T, O), n = Math.ceil(d.length() / 1.2); let bone = 0, lung = 0; for (let i = 3; i < n; i++) { const t = i / n, l = lab(TV_, META.thorax, O.x + d.x * t, O.y + d.y * t, O.z + d.z * t); if (l === 1 || (cart && l === 2)) bone++; else if (l === 3) lung++; } return bone > 0 ? 0 : lung > 2 ? 0.5 : 1; }
// 肋間判斷：用建置時量好的左側第 2–7 肋（含肋軟骨）高度。n>0＝第 n 肋間，n<0＝在第 |n| 肋或肋軟骨上，0＝判斷不了；m＝離最近肋緣幾 mm
function icsAtP(x, y, z) { const r = META.ribs, no = { n: 0, m: 0 }; if (!r) return no; const i = Math.round(Math.atan2(x - r.cx, -(y - r.cy)) * 180 / Math.PI / r.da); if (i < 0 || i >= r.n) return no;
  for (let n = 2; n <= 7; n++) { const p = r.z[n][i]; if (!p) continue; if (z >= p[0] && z <= p[1]) return { n: -n, m: 0 }; const q = n < 7 ? r.z[n + 1][i] : null; if (q && z < p[0] && z > q[1]) return { n, m: Math.min(p[0] - z, z - q[1]) }; } return no; }
function icsAt(x, z) { return icsAtP(x, skinY(x, z), z); }   // 前視圖表上的點
const icsNameN = (n) => n > 0 ? '左第 ' + n + ' 肋間' : n < 0 ? '左第 ' + -n + ' 肋（含肋軟骨）上' : '第 2–7 肋範圍外';
function icsName(x, z) { return icsNameN(icsAt(x, z).n); }
function icsNameP(p) { return icsNameN(icsAtP(p.x, p.y, p.z).n); }   // 世界座標點（側面圖表上的點要用實際 y 算方位角）
// 皮膚正下方 45 mm 內：1＝有骨頭，2＝有肋軟骨，0＝都沒有
function under(x, z) { const y = skinY(x, z); let c = 0; for (let t = 2; t < 45; t += 1.2) { const v = lab(TV_, META.thorax, x, y + t, z); if (v === 1) return 1; if (v === 2) c = 2; } return c; }
// ---------- Slide：沿皮膚曲面走 ----------
function skinOK(x, z, ch) { ch = ch || CH.front; const s = ch.s, HF = ch.hf, i = Math.floor((x - s.x0) / s.s), j = Math.floor((z - s.z0) / s.s); if (i < 0 || j < 0 || i >= s.nx - 1 || j >= s.nz - 1) return false; const o = i + s.nx * j; return HF[o] < 9000 && HF[o + 1] < 9000 && HF[o + s.nx] < 9000 && HF[o + s.nx + 1] < 9000; }
// 皮膚朝外的法向（高度場的中央差分，跨 ±3 mm）；圖表本地座標
function skinN(x, z, ch) { const d = 3; return new V3((skinY(x + d, z, ch) - skinY(x - d, z, ch)) / (2 * d), -1, (skinY(x, z + d, ch) - skinY(x, z - d, ch)) / (2 * d)).normalize(); }
// 沿皮膚往圖表 u 軸（前視＝病人左；側面＝往左後繞）、往頭側的切線方向；圖表本地座標
function skinT(x, z, ch) { const n = skinN(x, z, ch); return { n, ex: new V3(1, 0, 0).addScaledVector(n, -n.x).normalize(), ez: new V3(0, 0, 1).addScaledVector(n, -n.z).normalize() }; }
// 這個皮膚點是不是在胸壁上：附近高度場完整，而且往內 70 mm 內有胸廓或心臟（手臂、腹部＝不是）
function onChest(x, z, ch) { ch = ch || CH.front; for (const [a, b] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (!skinOK(x + a, z + b, ch)) return false; const y = skinY(x, z, ch), n = skinN(x, z, ch);
  for (let t = 3; t < 70; t += 1.5) { const q = ch.w(x - n.x * t, y - n.y * t), pz = z - n.z * t; if (lab(TV_, META.thorax, q[0], q[1], pz) || lab(HV, META.heart, q[0], q[1], pz)) return true; } return false; }
// 從聲窗起點沿皮膚走：sx＝沿圖表 u 軸的弧長（往病人左）、sz＝往頭側的弧長（mm），在聲窗自己的圖表上走。每 0.5 mm 一步：方向取當地切線，走完沿法向貼回皮膚；走到胸壁以外或遇到高度斷層就停。
// 回傳 u、z（圖表本地）、O（世界座標點）、x（世界）與實際走到的弧長
function slideTo(w, sx, sz) { const ch = CH[w.ch] || CH.front; let x = w.u, z = w.z, got = 0, why = ''; const len = Math.hypot(sx, sz), out = () => { const q = ch.w(x, skinY(x, z, ch)); return { u: x, z, x: q[0], O: new V3(q[0], q[1], z), ch, got, len, why }; }; if (len < 1e-6) return out();
  const ux = sx / len, uz = sz / len;
  while (got < len - 1e-6) { const h = Math.min(0.5, len - got), t = skinT(x, z, ch), d = t.ex.multiplyScalar(ux).addScaledVector(t.ez, uz).normalize(), y = skinY(x, z, ch);
    let px = x + d.x * h, py = y + d.y * h, pz = z + d.z * h, g = 0, mv = 0; const k = 1 / Math.abs(t.n.y);
    for (let i = 0; i < 4; i++) { g = py - skinY(px, pz, ch); const s = g / k; px += t.n.x * s; py += t.n.y * s; pz += t.n.z * s; mv += Math.abs(s); }
    if (Math.abs(py - skinY(px, pz, ch)) > 0.6 || mv > 2.5) { why = '斷層'; break; } if (!onChest(px, pz, ch)) { why = '胸壁外'; break; } x = px; z = pz; got += h; }
  return out(); }
const P = (k) => new V3(...META.land[k]);
// 過 O、離各點（加權）最近的平面的法向：散布矩陣的最小特徵向量（對 trace·I − M 做冪迭代）
function planeN(O, pts) { const M = [0, 0, 0, 0, 0, 0]; for (const [p, w] of pts) { const x = p.x - O.x, y = p.y - O.y, z = p.z - O.z; M[0] += w * x * x; M[1] += w * x * y; M[2] += w * x * z; M[3] += w * y * y; M[4] += w * y * z; M[5] += w * z * z; }
  const tr = M[0] + M[3] + M[5], n = new V3(0.31, 0.52, 0.8).normalize(); for (let i = 0; i < 300; i++) n.set(tr * n.x - (M[0] * n.x + M[1] * n.y + M[2] * n.z), tr * n.y - (M[1] * n.x + M[3] * n.y + M[4] * n.z), tr * n.z - (M[2] * n.x + M[4] * n.y + M[5] * n.z)).normalize(); return n; }
function findWindows() {
  const MV = P('MV'), TVc = P('TV'), apex = P('apex'), Ao = P('AoRoot'), LV = P('LV'), LA = P('LA'), RV = P('RV'), RA = P('RA');
  // 心尖四腔：左心室長軸往心尖延伸到皮膚，在出口附近的第 5 肋間（ASE 2019 p.26 的起手位置）找看得到四個腔、離長軸最近的點
  { const d = new V3().subVectors(apex, MV).normalize(); let p = apex.clone(); for (let t = 0; t < 200; t++) { p.addScaledVector(d, 1); if (p.y <= skinY(p.x, p.z)) break; }
    const tg = [MV, TVc, LV, RV, LA, RA]; let best = null;
    for (const need of [5, 0]) { if (best) break;
      for (let dx = -34; dx <= 34; dx += 1) for (let dz = -34; dz <= 34; dz += 1) { const x = p.x + dx, z = p.z + dz, y = skinY(x, z); if (y > 9000 || y === 0) continue; const ic = icsAt(x, z); if (need && ic.n !== need) continue; const O = new V3(x, y, z); let sc = 0; for (const T of tg) sc += pathScore(O, T);
        const v = O.clone().sub(apex), off = v.addScaledVector(d, -v.dot(d)).length(); const s2 = sc - 0.02 * off + 0.03 * Math.min(ic.m, 4); if (!best || s2 > best.s2) best = { sc, s2, O, off }; } }
    // V2.3：起點在前視圖表找，再換到側面圖表（同一個 u、z，皮膚取側面圖表的值；兩張圖在這裡差不到 1 mm）
    const ch = CH.side, lu = ch.l(best.O.x, best.O.y)[0], q = ch.w(lu, skinY(lu, best.O.z, ch));
    const O = new V3(q[0], q[1], best.O.z), crux = MV.clone().add(TVc).multiplyScalar(0.5), A = crux.clone().sub(O).normalize(), n = new V3().crossVectors(MV.clone().sub(O), TVc.clone().sub(O)).normalize(); let L = new V3().crossVectors(n, A).normalize(); if (L.dot(MV.clone().sub(TVc)) < 0) L.negate();
    // V1.1：marker 往 ASE 起手的 4–5 點鐘轉 30°（本模型轉到約 3.4 點鐘還保有四腔，再轉就失去三尖瓣；本頁設定）
    L.applyAxisAngle(A, rad(30));
    WIN.a4c = { name: '心尖・四腔', ch: 'side', u: lu, x: O.x, z: O.z, O, A, L, sc: best.sc, max: 6, off: best.off, exit: p.clone() }; }
  // 胸骨旁長軸：起點限在胸骨左緣旁的第 3 或第 4 肋間（ASE 2019 p.24），正下方沒有骨頭和肋軟骨；切面過探頭，取主動脈根部、二尖瓣、左心室中心（權重 1）、左心房（0.5）、心尖（0.3）離切面加權距離最小的那一面
  { const tg = [Ao, MV, LV, LA], edge = {}; let best = null;
    const plaxN = (O) => { const u = MV.clone().sub(O).normalize(), n0 = new V3().crossVectors(u, apex.clone().sub(O)).normalize(), m0 = new V3().crossVectors(u, n0);
      const pts = [[Ao, 1], [MV, 1], [LV, 1], [LA, 0.5], [apex, 0.3]].map(([p, w]) => [p.clone().sub(O), w]); let bn = n0, be = 1e9; const n = new V3();
      for (let a = -0.3; a <= 0.3; a += 0.01) for (let b = -0.3; b <= 0.3; b += 0.01) { n.copy(n0).addScaledVector(u, a).addScaledVector(m0, b).normalize(); let e = 0; for (const [p, w] of pts) { const d = n.dot(p); e += w * d * d; } if (e < be) { be = e; bn = n.clone(); } } return bn; };
    const edgeAt = (z) => { if (edge[z] === undefined) { let x = 0; while (x < 60 && under(x, z) === 1) x++; edge[z] = x; } return edge[z]; };
    for (const need of [1, 0]) { if (best) break;
      for (let z = Math.round(Ao.z) - 60; z <= Ao.z + 50; z++) { const e = edgeAt(z); for (let x = e + 10; x <= e + 45; x++) { const y = skinY(x, z); if (y > 9000 || y === 0) continue; const ic = icsAt(x, z); if (need && ic.n !== 3 && ic.n !== 4) continue; if (under(x, z)) continue;
        const O = new V3(x, y, z), n = plaxN(O); let sc = 0; for (const t of tg) sc += pathScore(O, t, 1);
        const s2 = sc - 0.03 * Math.abs(n.dot(Ao.clone().sub(O))) + 0.05 * Math.min(ic.m, 4) - 0.01 * Math.abs(x - e - 15); if (!best || s2 > best.s2) best = { sc, s2, O, n, e }; } } }
    const O = best.O, n = best.n; let T = Ao.clone().add(LV).multiplyScalar(0.5); T.addScaledVector(n, -n.dot(T.clone().sub(O)));
    let A = T.clone().sub(O).normalize(); let L = new V3().crossVectors(n, A).normalize(); if (L.dot(Ao.clone().sub(apex)) < 0) L.negate();
    WIN.plax = { name: '胸骨旁・長軸', ch: 'front', u: O.x, x: O.x, z: O.z, O, A, L, sc: best.sc, max: 4, lat: O.x - best.e, aoOff: Math.abs(n.dot(Ao.clone().sub(O))) }; }
  // V2.4 劍突下：探頭放在上腹部中線、劍突下方（ASE 2019 p.38：肋弓交會處，marker 朝病人左約 3 點鐘，探頭指向左肩）。起點正下方 45 mm 內沒有骨頭和肋軟骨（往頭側 8 mm 也沒有），到四個腔與兩個房室瓣的路上沒有骨頭與肋軟骨；
  // 四腔面取過探頭、離四個腔與兩個房室瓣中心最近的那一面，波束中線對準 crux（本頁設定）
  { const tg = [MV, TVc, LV, RV, LA, RA], crux = MV.clone().add(TVc).multiplyScalar(0.5), z0 = Math.round(apex.z) - 90; let best = null;
    for (let z = z0; z <= z0 + 50; z++) for (let x = -12; x <= 12; x++) { if (!onChest(x, z) || under(x, z) || under(x, z + 8)) continue; const O = new V3(x, skinY(x, z), z); let sc = 0; for (const T of tg) sc += pathScore(O, T, 1);
      const s2 = sc + 0.02 * (z - z0) - 0.03 * Math.abs(x); if (!best || s2 > best.s2) best = { sc, s2, O }; }
    if (best) { const O = best.O, n = planeN(O, tg.map((p) => [p, 1])), T = crux.clone().addScaledVector(n, -n.dot(crux.clone().sub(O))), A = T.sub(O).normalize(); let L = new V3().crossVectors(n, A).normalize(); if (L.x < 0) L.negate();
      WIN.sc = { name: '劍突下・四腔', site: '劍突下（上腹部中線）', ch: 'front', u: O.x, x: O.x, z: O.z, O, A, L, sc: best.sc, max: 6, depth: 200 }; } }
  // V2.4 胸骨上窩：探頭放在胸骨柄上方的凹陷（ASE 2019 p.38：marker 從 12 點鐘往左肩轉到 1 點鐘）。起點正下方沒有骨頭，到主動脈弓與降主動脈近端的路上沒有骨頭；
  // 切面取過探頭、離主動脈弓、降主動脈近端、升主動脈遠端（權重 0.5）最近的那一面，波束中線取升、降主動脈兩個方向的中間，marker 朝降主動脈那一側（本頁設定）
  if (META.land.arch) { const arch = P('arch'), dT = P('descTop'), aT = P('ascTop'), z0 = Math.round(arch.z) + 36; let best = null;
    for (let z = z0; z <= z0 + 24; z++) for (let x = -10; x <= 10; x++) { if (!onChest(x, z) || under(x, z)) continue; const O = new V3(x, skinY(x, z), z), sc = pathScore(O, arch, 1) + pathScore(O, dT, 1);
      const s2 = sc - 0.02 * (z - z0) - 0.03 * Math.abs(x); if (!best || s2 > best.s2) best = { sc, s2, O }; }
    if (best) { const O = best.O, n = planeN(O, [[arch, 1], [dT, 1], [aT, 0.5]]), pj = (p) => { const v = p.clone().sub(O); return v.addScaledVector(n, -n.dot(v)).normalize(); }, A = pj(aT).add(pj(dT)).normalize(); let L = new V3().crossVectors(n, A).normalize(); if (L.dot(dT.clone().sub(aT)) < 0) L.negate();
      WIN.ssn = { name: '胸骨上窩・主動脈弓', site: '胸骨上窩', ch: 'front', u: O.x, x: O.x, z: O.z, O, A, L, sc: best.sc, max: 2, depth: 120, press: 20 }; } }   // press：探頭往後壓進胸骨上窩的量（mm，本頁設定）；不壓的話半個扇形被胸骨柄擋
  WIN.tee = { name: '經食道', site: '食道中段', tee: 1, depth: 150 };   // V2.6：不在胸壁上，姿勢走 teePose()
}
// ── V2.6 經食道（TEE）：探頭走的路徑與姿勢 ──
// 路徑＝BodyParts3D 食道中心線；z 1254–1314 往病人右挪最多 13 mm（擺位後的降主動脈和原位食道重疊），z 1212–1296 再往前挪 3–8 mm（貼近左心房後壁），都是本頁設定。
// 最後七點是進胃那段：胃沒有模型，路徑貼著左心室下壁底下、順著左心室長軸走，換能器面由朝前轉成朝上（等於實際操作的前屈），都是本頁設定。
// 每點 [x, y, z, 面朝上的比例, 往右挪了幾 mm]；探頭軸的方向用沒挪的中心線、前後各兩點算（挪位不帶歪探頭）。弧長 0＝路徑頂端（距門齒約 17 cm，本頁設定）。
const TEE_RAW = [[3.5, -96, 1398, 0], [5, -92, 1380, 0], [2, -88, 1362, 0], [-2, -84, 1344, 0], [-2, -78, 1326, 0], [-5, -76, 1314, 0, -7], [-10, -74, 1296, 0, -10], [-12, -75, 1284, 0, -13], [-12, -75, 1272, 0, -13], [-9, -76, 1260, 0, -9], [-4, -77, 1248, 0, -4], [0.8, -79, 1236, 0], [-0.6, -81, 1224, 0], [1, -83, 1212, 0], [0, -87, 1200, 0], [-1.6, -94, 1188, 0],
  [8, -99, 1180, 0.35], [22, -99, 1177, 0.7], [38, -96, 1178, 1], [52, -95, 1181, 1], [65, -98, 1183, 1], [79, -107, 1184, 1], [86, -111.5, 1184, 1]];
const TEE = (() => {
  const p = TEE_RAW.map(a => new V3(a[0], a[1], a[2])), n = p.length, s = [0], t = [], f = [];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + p[i].distanceTo(p[i - 1]));
  const c = TEE_RAW.map(a => new V3(a[0] - (a[4] || 0), a[1], a[2]));
  for (let i = 0; i < n; i++) { const w = i < 15 ? 2 : 1; t.push(new V3().subVectors(c[Math.min(n - 1, i + w)], c[Math.max(0, i - w)]).normalize()); const u = TEE_RAW[i][3]; f.push(new V3(0, u - 1, u).normalize()); }
  return { p, s, t, f, len: s[n - 1], s0: s[10], sG: s[15], in0: 170, bend: 16 };   // s0：起點（左心房後面）；sG：過了這裡算進胃；in0：路徑頂端距門齒 mm；bend：前屈、後屈時換能器跟著移位的等效長度 mm（食道裡空間小，取短；本頁設定）
})();
function teeAt(sa) {   // 沿弧長 sa（mm）取點：O 位置、T 探頭軸方向（往深處）、F 換能器面沒轉、沒屈時朝哪
  const q = TEE, n = q.p.length; sa = Math.max(0, Math.min(q.len, sa)); let i = 1; while (i < n - 1 && q.s[i] < sa) i++;
  const k = (sa - q.s[i - 1]) / (q.s[i] - q.s[i - 1]), mix = (a, b) => a.clone().multiplyScalar(1 - k).addScaledVector(b, k);
  const O = mix(q.p[i - 1], q.p[i]), T = mix(q.t[i - 1], q.t[i]).normalize(), F = mix(q.f[i - 1], q.f[i]);
  F.addScaledVector(T, -F.dot(T)).normalize(); return { O, T, F };
}
// 姿勢：S.sz 進退（mm，＋推進，0＝起點）、S.sx 轉探頭（°，＋向左轉＝逆時針）、S.tilt 前屈＋／後屈−、S.rock 側屈（＋往畫面右側那邊彎）、S.rot 晶片角度 0–180°。
// 0° 時畫面右邊＝病人左；90° 時畫面右邊＝頭側（Reeves 2013）。
function teePose() {
  const { O: O0, T, F } = teeAt(TEE.s0 + S.sz);
  const A1 = F.applyAxisAngle(T, -rad(S.sx)), b = rad(S.rock);
  const Tb = T.clone().applyAxisAngle(A1, b), L1 = new V3().crossVectors(A1, Tb).normalize();
  const a = rad(S.tilt), r = Math.abs(a) > 1e-4 ? TEE.bend / a : 0;   // 屈曲：換能器沿圓弧移位，沒屈時就在路徑上
  const O = O0.clone().addScaledVector(Tb, r ? r * Math.sin(a) - TEE.bend : 0).addScaledVector(A1, r ? r * (1 - Math.cos(a)) : 0);
  const A = A1.clone().multiplyScalar(Math.cos(a)).addScaledVector(Tb, -Math.sin(a)).normalize();
  const L = L1.clone().applyAxisAngle(A, rad(S.rot)).normalize();
  return { O, A, L, E: new V3().crossVectors(A, L).normalize(), Et: new V3().crossVectors(A, L1).normalize(), sl: null, O0, T, Tt: Tb.clone().multiplyScalar(Math.cos(a)).addScaledVector(A1, Math.sin(a)).normalize(), L1 };
}
function pose() {
  if (S.win === 'tee') return teePose();
  const w = WIN[S.win], sl = slideTo(w, S.sx, S.sz), O = sl.O; if (w.press) O.y += w.press;   // V2.4：胸骨上窩的探頭往後壓進凹陷（本頁設定）
  const A = w.A.clone(), L = w.L.clone(), E = new V3().crossVectors(A, L);
  L.applyAxisAngle(A, rad(S.rot)); E.applyAxisAngle(A, rad(S.rot)); const Et = E.clone();
  A.applyAxisAngle(L, rad(S.tilt)); E.applyAxisAngle(L, rad(S.tilt));
  A.applyAxisAngle(E, rad(S.rock)); L.applyAxisAngle(E, rad(S.rock));
  return { O, A: A.normalize(), L: L.normalize(), E: E.normalize(), Et, sl };
}
function dirName(v) { const a = [[v.x, '病人左', '病人右'], [v.y, '後', '前'], [v.z, '頭側', '腳側']].sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])); return a.slice(0, 2).filter(c => Math.abs(c[0]) > 0.38).map(c => c[0] > 0 ? c[1] : c[2]).join('、'); }

// ---------- 著色器 ----------
const GL_COMMON = `
precision highp float; precision highp sampler3D;
uniform sampler3D uHeart, uThorax, uNoise;
uniform vec3 uHO, uHSz, uTO, uTSz, uO, uA, uL;
uniform float uDepth, uHalf, uGain, uBone, uLung, uTint;
${BEAT.GL_DEF}${BEAT.GL_VALVE}
float hl(vec3 p){ vec3 c=(p-uHO)/uHSz; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return 0.; return floor(texture(uHeart,c).r*255.+.5); }
float tl(vec3 p){ vec3 c=(p-uTO)/uTSz; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return 0.; return floor(texture(uThorax,c).r*255.+.5); }
float echoOf(float h, float t){
  if(h<.5){ if(t>5.5) return 0.8; if(t>4.5) return 0.012; if(t>3.5) return 0.33; if(t>2.5) return uLung>.5?0.55:0.24; if(t>1.5) return 0.10; if(t>.5) return 0.95; return 0.24; }
  if(h<1.5) return 0.42; if(h<5.5) return 0.012; if(h<8.5) return 0.9; if(h<9.5) return 0.5; if(h<12.5) return 0.012; if(h<13.5) return 0.8; if(h<14.5) return 0.9; if(h<15.5) return 1.15; return 0.012; }   // V2.2：心包（15）最亮；瓣膜 0.9；心內膜＝心肌 0.42＋交界 0.24
bool blood(float h){ return (h>1.5&&h<5.5)||(h>9.5&&h<12.5)||h>15.5; }${BEAT.GL_HLV}
vec3 wp(float r, float th){ return uO + r*(cos(th)*uA + sin(th)*uL); }
float hash(float n){ return fract(sin(n*91.3458)*47453.5453); }
float speck(vec3 p){ return texture(uNoise,p/10.56).r * texture(uNoise,p.zxy/6.9+.37).r; }
vec3 tintOf(float h){ if(h<1.5) return vec3(0.); if(h<2.5) return vec3(.95,.6,.12); if(h<3.5) return vec3(.9,.45,.8); if(h<4.5) return vec3(.15,.75,.7); if(h<5.5) return vec3(.55,.85,.3); if(h<8.5) return vec3(.95,.9,.3); if(h<9.5) return vec3(.7,.45,.25); if(h<10.5) return vec3(.95,.2,.2); if(h<11.5) return vec3(.25,.45,.95); if(h<12.5) return vec3(.45,.55,.8); if(h<13.5) return vec3(0.); if(h<14.5) return vec3(.95,.9,.3); if(h<15.5) return vec3(.85,.85,.6); return vec3(.45,.55,.8); }
vec4 bmode(float r, float th){
  if(r>uDepth||abs(th)>uHalf||r<1.5) return vec4(0.,0.,0.,0.);
  float e=0., em=0., h0=0., t0=0.; vec3 pc=wp(r,th), dd=pc-undef(pc);   // V2.0：心臟跳動，取樣點先反變形回資料姿勢（胸廓不動）
  float lw=mix(0.0032,0.0078,r/uDepth);   // V2.2：側向取樣間隔隨深度加大（越深越糊）
  for(int j=0;j<5;j++){ float o=(float(j)-2.)*lw; vec3 p=wp(r,th+o); float h=hlV(p-dd); if(j==2) h0=h; float t=h<.5?tl(p):0.; if(j==2) t0=t; float v=echoOf(h,t); e+=v; em=max(em,v); }
  e=mix(e/5., em, 0.45);
  if(blood(hlV(wp(r-.7,th)-dd))!=blood(hlV(wp(r+.7,th)-dd))) e+=0.24;
  float c=0.012, q=th/c, f=fract(q); f=f*f*(3.-2.*f); float ta=floor(q)*c;
  float s=mix(speck(wp(r,ta)-dd), speck(wp(r,ta+c)-dd), f)*4.;
  float c2=0.03, q2=th/c2, f2=fract(q2); f2=f2*f2*(3.-2.*f2); float tb=floor(q2)*c2;   // V2.2：深處混進側向更長的斑點
  s=mix(s, mix(speck(wp(r,tb)-dd), speck(wp(r,tb+c2)-dd), f2)*4., 0.75*smoothstep(0.25,1.,r/uDepth));
  float I=e*(0.22+0.78*s);
  float T=1.;
  if(uBone>.5||uLung>.5){ float j0=hash(floor(q)); for(int i=0;i<60;i++){ float rr=(float(i)+j0)*2.4; if(rr>=r-1.2) break; float t=tl(wp(rr,th)); if(t>3.5){ } else if(t>2.5){ if(uLung>.5) T*=0.35; } else if(t>1.5) T*=0.95; else if(t>.5){ if(uBone>.5) T*=0.22; } if(T<0.01) break; } }
  I*=T*mix(1.05,0.72,r/uDepth);
  I=pow(clamp(I*uGain,0.,1.),0.75);
  vec3 tn=tintOf(h0); if(h0<.5&&t0>4.5&&t0<5.5) tn=(pc.z<1131.?pc.x<0.:pc.y<-104.+(pc.z-1131.)*.5)?vec3(.45,.55,.8):vec3(.95,.2,.2);   // V2.4：胸廓體積裡的血管腔（下腔靜脈下段、降主動脈下段）也上色；分界和 ui.js 的 isIVC 同一條
  vec3 col=vec3(I)+uTint*tn*0.55*mix(.3,1.,T);   // V2.4：聲影裡的上色跟著變淡（原本聲影全黑、顏色卻照樣亮）
  return vec4(col,1.);
}`;
const FS_US = GL_COMMON + `
uniform float uAspect; varying vec2 vUv;
void main(){ float H=uDepth*1.08; float d=(1.-vUv.y)*H-0.03*H, x=(vUv.x-.5)*H*uAspect; if(d<0.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
  vec4 c=bmode(length(vec2(x,d)), atan(x,d)); gl_FragColor=vec4(c.rgb*c.a,1.); }`;
const FS_FAN = GL_COMMON + `
varying vec2 vLoc; uniform float uFanTex;
void main(){ vec4 c=uFanTex>.5?bmode(length(vLoc), atan(vLoc.x,vLoc.y)):vec4(.18,.75,.7,1.); if(c.a<.5) discard; gl_FragColor=vec4(c.rgb,uFanTex>.5?1.:.25); }`;

// ---------- 載入（失敗自動重試 3 次，最後給重試鈕） ----------
async function loadAll() {
  const lm = $('#loadmsg'), wait = [1500, 4000, 8000];
  for (let i = 0; ; i++) {
    try {
      const r = await fetch('data/meta.json'); if (!r.ok) throw new Error('meta.json ' + r.status);
      const meta = await r.json();
      const [hv, tv, mb] = await Promise.all([getBin('data/heart_vol.gz.wasm'), getBin('data/thorax_vol.gz.wasm'), getBin('data/meshes.gz.wasm')]);
      return { meta, hv, tv, mb };
    } catch (e) {
      if (i >= 3) throw e;
      lm.textContent = '載入失敗，' + (wait[i] / 1000) + ' 秒後自動重試（第 ' + (i + 1) + ' 次）…';
      await new Promise((ok) => setTimeout(ok, wait[i])); lm.textContent = '載入中…';
    }
  }
}
function boot() {
  $('#bretry').hidden = true; $('#loadmsg').textContent = '載入中…'; $('#load').hidden = false;
  loadAll().then(init).catch((e) => { $('#loadmsg').textContent = '載入失敗：' + e.message; $('#bretry').hidden = false; console.error(e); });
}

function init(d) {
  META = d.meta; HV = d.hv; TV_ = d.tv; const mb = d.mb, s = META.skin, s2 = META.skin2; setCharts(new Float32Array(mb.buffer, s.off, s.nx * s.nz), s2 ? new Float32Array(mb.buffer, s2.off, s2.nx * s2.nz) : null);
  if (UI.stored.vis) for (const k in vis) if (k in UI.stored.vis) vis[k] = UI.stored.vis[k] ? 1 : 0;
  if (['slide', 'rot', 'tilt', 'rock'].includes(UI.stored.mode)) S.mode = UI.stored.mode;
  findWindows();

  const tex3 = (data, n, lin, rep) => { const t = new THREE.DataTexture3D(data, n[0], n[1], n[2]); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; if (rep) t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const nz = new Uint8Array(32 ** 3); { let a = 1234567; for (let i = 0; i < nz.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; nz[i] = a >>> 24; } }
  const g = META.heart, t = META.thorax;
  const U = { uHeart: { value: tex3(HV, g.n) }, uThorax: { value: tex3(TV_, t.n) }, uNoise: { value: tex3(nz, [32, 32, 32], 1, 1) },
    uHO: { value: new V3(...g.o) }, uHSz: { value: new V3(g.n[0] * g.s, g.n[1] * g.s, g.n[2] * g.s) }, uTO: { value: new V3(...t.o) }, uTSz: { value: new V3(t.n[0] * t.s, t.n[1] * t.s, t.n[2] * t.s) },
    uO: { value: new V3() }, uA: { value: new V3() }, uL: { value: new V3() }, uDepth: { value: 160 }, uHalf: { value: rad(45) }, uGain: { value: 1.25 }, uBone: { value: 1 }, uLung: { value: 0 }, uTint: { value: 0 }, uAspect: { value: 1.316 }, uFanTex: { value: 1 } };
  // V2.0 心臟跳動：變形場（2 mm 格、RGBA8）＋四個瓣的開合
  const DEF = BEAT.init(HV, g, lab), tDef = new THREE.DataTexture3D(DEF.bytes, DEF.N[0], DEF.N[1], DEF.N[2]); tDef.format = THREE.RGBAFormat; tDef.type = THREE.UnsignedByteType; tDef.minFilter = tDef.magFilter = THREE.LinearFilter; tDef.unpackAlignment = 1; tDef.needsUpdate = true;
  Object.assign(U, { uDef: { value: tDef }, uDefO: { value: new V3(...DEF.O) }, uDefSz: { value: new V3(...DEF.Sz) }, uE: { value: 0 } }, BEAT.valveUniforms(V3));

  // 超音波畫面
  const cus = $('#cus'), rU = new THREE.WebGLRenderer({ canvas: cus, antialias: false, preserveDrawingBuffer: true }); rU.setPixelRatio(Math.min(2, devicePixelRatio));
  const sU = new THREE.Scene(), camU = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sU.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS_US, depthTest: false })));

  // 3D 場景
  const c3 = $('#c3d'), r3 = new THREE.WebGLRenderer({ canvas: c3, antialias: true, preserveDrawingBuffer: true }); r3.setPixelRatio(Math.min(2, devicePixelRatio)); r3.localClippingEnabled = true; r3.setClearColor(0x12151a);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 10, 5000); cam.up.set(0, 0, 1);
  const ctr = new V3(20, -125, 1232); cam.position.set(ctr.x + 230, ctr.y - 560, ctr.z + 90);
  const oc = new THREE.OrbitControls(cam, c3); oc.target.copy(ctr); oc.addEventListener('change', () => need3 = true); oc.update();
  const VIEW = { plax: [[20, -125, 1232], [230, -560, 90]], a4c: [[80, -125, 1222], [470, -430, 60]], sc: [[20, -150, 1190], [200, -560, -60]], ssn: [[10, -120, 1320], [230, -520, 160]], tee: [[20, -95, 1245], [330, 300, 300]] };   // 本頁設定：切聲窗時把視角轉到看得到探頭
  // V2.2：viewLerp＝切面「走過去」時鏡頭從目前位置滑到該聲窗的預設視角；faceFan＝鏡頭轉到正對扇形（留在目前那一側，切開的方向不翻）
  const viewLerp = (w) => { const [t, o] = VIEW[w], t0 = oc.target.clone(), p0 = cam.position.clone(), t1 = new V3(t[0], t[1], t[2]), p1 = new V3(t[0] + o[0], t[1] + o[1], t[2] + o[2]); return (k) => { oc.target.lerpVectors(t0, t1, k); cam.position.lerpVectors(p0, p1, k); oc.update(); need3 = true; }; };
  const faceFan = () => { const side = Math.sign(PZ.E.dot(cam.position.clone().sub(PZ.O))) || 1, t = PZ.O.clone().addScaledVector(PZ.A, S.depth * 0.55), d = S.depth * 0.75 / (Math.tan(rad(cam.fov / 2)) * Math.min(1, cam.aspect)); oc.target.copy(t); cam.position.copy(t).addScaledVector(PZ.E, side * Math.max(260, Math.min(oc.maxDistance, d))); oc.update(); need3 = true; };   // 距離：整片扇形（離中點最遠約 0.72×深度）放得進 3D 畫面較窄的那一邊
  const setView = (w) => { const [t, o] = VIEW[w]; oc.target.set(t[0], t[1], t[2]); cam.position.set(t[0] + o[0], t[1] + o[1], t[2] + o[2]); oc.update(); need3 = true; };
  sc.add(new THREE.HemisphereLight(0xffffff, 0x30343c, 0.85)); const dl = new THREE.DirectionalLight(0xffffff, 0.6); dl.position.set(200, -600, 400); sc.add(dl);
  const clip = new THREE.Plane(new V3(0, 1, 0), 0);
  const M = {}; const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0, side: THREE.DoubleSide }, o));
  const mats = { heart: mat(0xb5524f), valves: mat(0xf0dca0), pap: mat(0xc98672), aorta: mat(0xc0392b), pa: mat(0x3d6fb5), veins: mat(0x7d6aa8), bone: mat(0xddd6c4), cart: mat(0xa9c0cc), lungs: mat(0xc9a3a8, { transparent: true, opacity: 0.22, depthWrite: false }), liver: mat(0x8d5b47, { transparent: true, opacity: 0.55, depthWrite: false }), trachea: mat(0xbfd6e2, { transparent: true, opacity: 0.45, depthWrite: false }) };
  for (const [k, m] of Object.entries(META.meshes)) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mb.buffer, m.vOff, m.vN), 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(mb.buffer, m.iOff, m.iN), 1)); geo.computeVertexNormals(); M[k] = new THREE.Mesh(geo, mats[k]); sc.add(M[k]); }
  const cutSet = ['heart', 'valves', 'pap', 'aorta', 'pa', 'veins'];
  // V2.0：3D 心臟和超音波用同一個變形場；瓣膜網格另外繞瓣環轉（vid＝屬於哪個瓣）
  M.valves.geometry.setAttribute('vid', new THREE.BufferAttribute(BEAT.valveIds(M.valves.geometry.attributes.position.array, HV, g, lab), 1));
  const BU = ['uDef', 'uDefO', 'uDefSz', 'uE', 'uVc', 'uVn', 'uVe1', 'uVe2', 'uVR', 'uVa', 'uVring', 'uVpost', 'uVoff', 'uVdz'];
  // 二尖瓣、三尖瓣：資料網格塌掉不畫（vid＜1.5），改畫程序化示意瓣葉（每瓣 NA 個角度 × NS 段，位置在著色器裡算，和超音波同一套公式）
  { const { NA, NS } = BEAT.LEAF, nv = 2 * (NA + 1) * (NS + 1), lk = new Float32Array(nv), lps = new Float32Array(nv), ls = new Float32Array(nv), idx = []; let v = 0;
    for (let k = 0; k < 2; k++) { const b = v; for (let i = 0; i <= NA; i++) for (let j = 0; j <= NS; j++) { lk[v] = k; lps[v] = -Math.PI + 2 * Math.PI * i / NA; ls[v] = j / NS; v++; }
      for (let i = 0; i < NA; i++) for (let j = 0; j < NS; j++) { const a = b + i * (NS + 1) + j, c = a + NS + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    geo.setAttribute('lk', new THREE.BufferAttribute(lk, 1)); geo.setAttribute('lps', new THREE.BufferAttribute(lps, 1)); geo.setAttribute('ls', new THREE.BufferAttribute(ls, 1)); geo.setIndex(idx);
    mats.leaf = mat(0xf0dca0); M.leaf = new THREE.Mesh(geo, mats.leaf); M.leaf.frustumCulled = false; sc.add(M.leaf); cutSet.push('leaf'); }
  const beatVS = (sh) => { for (const k of BU) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nprecision highp sampler3D;' + BEAT.GL_DEF + '\n#ifdef VALVE_MESH\nattribute float vid;\n#endif\n#ifdef LEAF_MESH\nattribute float lk, lps, ls;\n#endif\n#if defined(VALVE_MESH)||defined(LEAF_MESH)' + BEAT.GL_VALVE + '\n#endif\n')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef LEAF_MESH\nint lK=int(lk+.5); float lOp=1.-uVa[lK]; vec3 lP=leafPos(lK,lps,ls,lOp); objectNormal=normalize(cross(leafPos(lK,lps+.03,ls,lOp)-lP, leafPos(lK,lps,ls+.08,lOp)-lP)+1e-6);\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef VALVE_MESH\nfloat yy; int vK=int(vid+.5); transformed=vK<2?uVc[vK]:vRot(vK,transformed,1.,yy);\n#endif\n#ifdef LEAF_MESH\ntransformed=lP;\n#endif\ntransformed+=uE*defAt(transformed);'); };
  for (const k of cutSet) { if (k === 'valves') mats[k].defines = { VALVE_MESH: '' }; if (k === 'leaf') mats[k].defines = { LEAF_MESH: '' }; mats[k].onBeforeCompile = beatVS; }
  // 皮膚（高度場）
  // V2.3：前視圖表畫正面；病人左側方位角超過 SKIN_AZ 的部分（側胸壁）改畫側面圖表，前視圖表在那個範圍的格子（垂下來的左手臂）不畫＝「左手舉起」，本頁設定
  { const pos = [], idx = [], az = (x, y) => Math.atan2(x, -(y + 100)) * 180 / Math.PI, two = CH.side !== CH.front, s2 = CH.side.s, zA = s2.z0, zB = s2.z0 + (s2.nz - 1) * s2.s;
    const add = (ch, keep) => { const c = ch.s, H = ch.hf, base = pos.length / 3; for (let j = 0; j < c.nz; j++) for (let i = 0; i < c.nx; i++) { const h = H[i + c.nx * j], q = ch.w(c.x0 + i * c.s, h > 9000 ? 0 : h); pos.push(q[0], q[1], c.z0 + j * c.s); }
      for (let j = 0; j < c.nz - 1; j++) for (let i = 0; i < c.nx - 1; i++) { const a = i + c.nx * j, b = a + 1, e = a + c.nx, d = e + 1, ys = [H[a], H[b], H[e], H[d]]; if (Math.max(...ys) > 9000 || Math.max(...ys) - Math.min(...ys) > 14) continue;
        const q = ch.w(c.x0 + (i + 0.5) * c.s, (ys[0] + ys[1] + ys[2] + ys[3]) / 4); if (!keep(q[0], q[1], c.z0 + (j + 0.5) * c.s)) continue; idx.push(base + a, base + b, base + e, base + b, base + d, base + e); } };
    add(CH.front, (x, y, z) => !two || !(x > 0 && z >= zA && z <= zB && az(x, y) > SKIN_AZ)); if (two) add(CH.side, (x, y) => x > 0 && az(x, y) > SKIN_AZ);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals(); M.skin = new THREE.Mesh(geo, mat(0xd2b49c, { transparent: true, opacity: 0.3, depthWrite: false })); M.skin.renderOrder = 5; sc.add(M.skin); }
  // 探頭（自己設計：石墨色機身＋青綠色 marker）
  const probe = new THREE.Group(); { const body = mat(0x3a3f48, { roughness: 0.5 }), face = mat(0x1d2026, { roughness: 0.35 }), mk = new THREE.MeshStandardMaterial({ color: 0x2fd4c4, emissive: 0x2fd4c4, emissiveIntensity: 0.7 });
    const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); probe.add(me); return me; };
    add(new THREE.BoxGeometry(24, 15, 5), face, 0, 0, -2.5);
    const cyl = (r1, r2, h, z, sy, m) => { const me = add(new THREE.CylinderGeometry(r1, r2, h, 28), m, 0, 0, z); me.rotation.x = Math.PI / 2; me.scale.set(1, 1, sy); return me; };
    cyl(12.5, 11, 24, -17, 0.62, body); cyl(11, 14, 62, -60, 0.72, body); const cap = add(new THREE.SphereGeometry(14, 24, 16), body, 0, 0, -91); cap.scale.set(1, 0.72, 0.5); cyl(3.2, 3.2, 46, -118, 1, face);
    add(new THREE.BoxGeometry(3.5, 5, 46), mk, 13.2, 0, -58); add(new THREE.SphereGeometry(2.6, 16, 12), mk, 13.5, 0, -8); sc.add(probe); }
  const hitBox = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 140, 12), new THREE.MeshBasicMaterial({ visible: false })); hitBox.rotation.x = Math.PI / 2; hitBox.position.z = -62; probe.add(hitBox);
  // V2.6 經食道：食道示意管、探頭管身、尖端（只在經食道聲窗顯示；不能在 3D 上拖，用滑桿與鍵盤）
  const teeG = new THREE.Group(); teeG.visible = false; sc.add(teeG);
  const teeTip = new THREE.Group(); teeTip.matrixAutoUpdate = false; teeG.add(teeTip);
  const teeMat = mat(0x22262c, { roughness: 0.5 }); let teeShaft = null, teeKey = '', limWin = null;
  {
    const eso = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(TEE.p), 120, 8.5, 12, false), new THREE.MeshStandardMaterial({ color: 0xd9a48a, roughness: 0.8, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); eso.renderOrder = 3; teeG.add(eso);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 30, 16), teeMat); body.position.y = -3; teeTip.add(body);   // 尖端：軸沿 Y＝探頭尖端方向，Z＝波束方向
    const face = new THREE.Mesh(new THREE.BoxGeometry(9, 13, 2), mat(0x2fd4c4, { roughness: 0.4 })); face.position.z = 5.6; teeTip.add(face);
  }
  const LIM = [{ sx: [-60, 60], sz: [-60, 60], rot: [-180, 180], tilt: [-60, 60], rock: [-45, 45] }, { sx: [-150, 150], sz: [-Math.round(TEE.s0 - 20), Math.floor(TEE.len - TEE.s0)], rot: [0, 180], tilt: [-40, 60], rock: [-40, 40] }];   // 五個動作的範圍：[經胸, 經食道]
  const teeBuild = () => {
    teeTip.matrix.makeBasis(new V3().crossVectors(PZ.Tt, PZ.A).normalize(), PZ.Tt, PZ.A).setPosition(PZ.O); teeTip.matrixWorldNeedsUpdate = true;
    const key = [S.sz, S.sx, S.tilt, S.rock].join(); if (key === teeKey) return; teeKey = key;
    const pts = [], sEnd = TEE.s0 + S.sz - TEE.bend; for (let s = 0; s < sEnd - 4; s += 10) pts.push(teeAt(s).O);
    pts.push(teeAt(Math.max(0, sEnd)).O, PZ.O.clone().addScaledVector(PZ.Tt, -9), PZ.O.clone().addScaledVector(PZ.Tt, -2));
    if (teeShaft) { teeShaft.geometry.dispose(); teeG.remove(teeShaft); }
    teeShaft = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 4), 4.5, 10, false), teeMat); teeG.add(teeShaft);
  };
  // 掃描面
  const fanMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vLoc; void main(){ vLoc=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FS_FAN, side: THREE.DoubleSide, transparent: true });
  const fan = new THREE.Mesh(new THREE.BufferGeometry(), fanMat); fan.renderOrder = 3; sc.add(fan); let fanDepth = 0;
  const fanEdge = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2fd4c4 })); sc.add(fanEdge);
  // V2.1：M-mode 游標線（金色，從探頭出發；和扇形同一個矩陣）
  const mmLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0c040, depthTest: false, transparent: true })); mmLine.renderOrder = 5; mmLine.visible = false; mmLine.frustumCulled = false; sc.add(mmLine);
  const mmSync = () => { const a = rad(MM.ang), D = S.depth; mmLine.geometry.setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(D * Math.sin(a), 0, D * Math.cos(a))]); mmLine.visible = MM.on; need3 = needU = true; };
  // V2.5：Doppler 游標線（綠），PW／CW 頻譜開著才顯示；彩色疊圖只畫在 2D 超音波畫面
  const dopLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x6fe07f, depthTest: false, transparent: true })); dopLine.renderOrder = 5; dopLine.visible = false; dopLine.frustumCulled = false; sc.add(dopLine);
  const dopSync = () => { const a = rad(DOP.ang), D = S.depth; dopLine.geometry.setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(D * Math.sin(a), 0, D * Math.cos(a))]); dopLine.visible = !!DOP.spec; need3 = needU = true; };
  const mkDot = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2fd4c4 })); sc.add(mkDot);
  function fanGeo(D) { const n = 48, p = [0, 0, 0], idx = [], e = [0, 0, 0]; for (let i = 0; i <= n; i++) { const th = rad(-45 + 90 * i / n); p.push(D * Math.sin(th), 0, D * Math.cos(th)); e.push(D * Math.sin(th), 0, D * Math.cos(th)); if (i) idx.push(0, i, i + 1); }
    fan.geometry.dispose(); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g2.setIndex(idx); fan.geometry = g2; fanEdge.geometry.dispose(); const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(e, 3)); fanEdge.geometry = g3; fanDepth = D; }

  // ---------- 鏡頭縮放（觸控板捏合、Safari 手勢、觸控） ----------
  oc.minDistance = 185; oc.maxDistance = 1900;
  const camDist = () => cam.position.distanceTo(oc.target);
  const dolly = (f) => { const v = cam.position.clone().sub(oc.target), l = Math.max(oc.minDistance, Math.min(oc.maxDistance, v.length() * f)); cam.position.copy(oc.target).add(v.setLength(l)); oc.update(); need3 = true; };
  c3.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); e.stopImmediatePropagation(); dolly(Math.exp(e.deltaY * 0.025)); } else oc.zoomSpeed = 1; }, { capture: true, passive: false });
  c3.addEventListener('pointerdown', (e) => { oc.zoomSpeed = e.pointerType === 'touch' ? 2.6 : 1; }, true);
  let gs = 0;
  c3.addEventListener('gesturestart', (e) => { e.preventDefault(); gs = camDist(); });
  c3.addEventListener('gesturechange', (e) => { e.preventDefault(); if (gs && e.scale > 0) dolly(gs / Math.pow(e.scale, 1.6) / camDist()); });
  const stageColor = () => { const v = getComputedStyle(document.documentElement).getPropertyValue('--stage').trim(); if (v) r3.setClearColor(new THREE.Color(v)); need3 = true; };

  // ---------- 更新 ----------
  let PZ = null;
  const sgn = (v) => (v > 0 ? '+' : '') + v.toFixed(0);
  function apply() {
    PZ = pose(); U.uO.value.copy(PZ.O); U.uA.value.copy(PZ.A); U.uL.value.copy(PZ.L); U.uDepth.value = S.depth; U.uGain.value = S.gain; U.uBone.value = S.bsh; U.uLung.value = S.lsh; U.uTint.value = S.tint; U.uFanTex.value = vis.fan;
    if (fanDepth !== S.depth) fanGeo(S.depth);
    const m = new THREE.Matrix4().makeBasis(PZ.L, PZ.E, PZ.A).setPosition(PZ.O); for (const o of [probe, fan, fanEdge, mmLine, dopLine]) { o.matrixAutoUpdate = false; o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; }
    const tee = !!WIN[S.win].tee; probe.visible = !tee; teeG.visible = tee; if (tee) teeBuild(); $('#hudp').hidden = tee; $('#hudt').hidden = !tee;
    if (limWin !== tee) { limWin = tee; const q = LIM[tee ? 1 : 0]; for (const k in q) { $('#' + k).min = q[k][0]; $('#' + k).max = q[k][1]; } }
    mkDot.position.copy(PZ.O).addScaledVector(PZ.L, tee ? 7 : 16).addScaledVector(PZ.A, tee ? 7 : 6);
    for (const k of ['sx', 'sz', 'rot', 'tilt', 'rock']) $('#' + k).value = S[k];
    $('#osx').textContent = sgn(S.sx) + (tee ? '°' : ' mm'); $('#osz').textContent = sgn(S.sz) + ' mm';
    for (const k of ['rot', 'tilt', 'rock']) $('#o' + k).textContent = (tee && k === 'rot' ? S[k] : sgn(S[k])) + '°';
    $('#depth').value = S.depth / 10; $('#gain').value = S.gain; $('#odepth').textContent = (S.depth / 10).toFixed(0) + ' cm'; $('#ogain').textContent = S.gain.toFixed(2);
    $('#bsh').checked = !!S.bsh; $('#lsh').checked = !!S.lsh; $('#tint').checked = !!S.tint; $('#lg').hidden = !S.tint;
    $$('#vis input').forEach((i) => { i.checked = !!vis[i.dataset.v]; });
    $('#stilt').textContent = tee ? '＋＝前屈（波束偏' + dirName(PZ.T.clone().negate()) + '）　−＝後屈' : '＋＝波束朝' + dirName(PZ.Et.clone().negate()) + '；切面改變';
    if (tee) { const cm = (TEE.in0 + TEE.s0 + S.sz) / 10; $('#mk').textContent = '探頭在：' + (S.sz >= TEE.sG - TEE.s0 ? '胃內（經胃）' : cm < 25 ? '食道上段' : '食道中段') + '，距門齒約 ' + cm.toFixed(0) + ' cm（本頁設定）　畫面右：' + dirName(PZ.L) + '　波束朝：' + dirName(PZ.A); }
    else $('#mk').textContent = '探頭在：' + (WIN[S.win].site ? WIN[S.win].site + (S.sx || S.sz ? '，已移開 ' + Math.hypot(S.sx, S.sz).toFixed(0) + ' mm' : '') : icsNameP(PZ.O)) + '　marker 朝：' + dirName(PZ.L) + '　波束朝：' + dirName(PZ.A);
    $$('[data-win]').forEach((b) => b.classList.toggle('on', b.dataset.win === S.win)); $$('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
    UI.sync(); need3 = needU = true; mmSync(); MM.dirty(); dopSync(); DOP.dirty();
  }
  function overlay() {
    const cv = $('#cov'), w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const H = S.depth * 1.08, k = h / H, y0 = 0.03 * H * k; c.strokeStyle = '#8b94a1'; c.fillStyle = '#8b94a1'; c.font = '11px sans-serif'; c.lineWidth = 1; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    for (let cm = 0; cm * 10 <= S.depth; cm++) { const y = y0 + cm * 10 * k, big = cm % 5 === 0; c.beginPath(); c.moveTo(w - 8, y); c.lineTo(w - (big ? 18 : 13), y); c.stroke(); if (big && cm) c.fillText(cm, w - 34, y + 4); }
    { const bb = $('#bdop') || $('#bnames'), my = Math.max(y0 + 6, bb.getBoundingClientRect().bottom - cv.getBoundingClientRect().top + 15), t = WIN[S.win].tee ? '畫面右＝' + dirName(PZ.L) : 'marker 側', mx = w - 22 - c.measureText(t).width; c.fillStyle = '#2fd4c4'; c.beginPath(); c.arc(mx - 9, my - 4, 5, 0, 7); c.fill(); c.fillText(t, mx, my); }   /* V2.6：圓點與文字移到按鈕列下方靠右（V2.5 加 Doppler 三顆鈕後，原本扇形頂點旁的位置被按鈕蓋住） */
    c.fillStyle = '#8b94a1'; const vn = UI.viewNow && UI.viewNow(); c.fillText((vn ? vn.name + ' ' + vn.ab : WIN[S.win].name + '起點' + (S.sx || S.sz || S.rot || S.tilt || S.rock ? '・已移動' : '')) + '　深度 ' + S.depth / 10 + ' cm' + (w < 360 ? '' : '　合成影像（示意）'), 8, h - 8);
    DOP.overlayColor(c, w, h, k, y0);
    if (UI.names) UI.drawLabels(c, w, h, k, y0);
    if (MM.on) MM.overlay(c, w, h, k, y0);
    DOP.overlay(c, w, h, k, y0);
    const rk = [S.win, S.sx, S.sz, S.rot, S.tilt, S.rock, S.depth].join(); if (PZ && rk !== ribKey) { ribKey = rk; ribFrac = UI.ribBlock(PZ, S.depth); }
    UI.ribHint = !!S.bsh && ribFrac >= 0.5; // 大半條波束只算骨頭就變黑時，畫面中間提示一行
    if (UI.ribHint) { const t = (w < 360 ? '' : '▲ ') + '大半個扇形被' + (S.win === 'tee' ? '脊椎或肋骨' : S.win === 'ssn' ? '胸骨柄或鎖骨' : S.win === 'sc' ? '肋骨或胸骨' : '肋骨') + '擋住（聲影）'; c.font = '600 12px system-ui, -apple-system, "PingFang TC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(t).width + 16, yy = y0 + S.depth * 0.45 * k; c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(w / 2 - tw / 2, yy - 12, tw, 24); c.strokeStyle = '#f0c040'; c.lineWidth = 1; c.strokeRect(w / 2 - tw / 2 + 0.5, yy - 11.5, tw - 1, 23); c.fillStyle = '#f0c040'; c.fillText(t, w / 2, yy + 0.5); }
  }
  let ribKey = '', ribFrac = 0;
  function resize() {
    const st = $('#stage'), w = st.clientWidth, h = st.clientHeight; if (w > 0 && h > 0) { r3.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); need3 = true; }
    const ub = $('#usbox'), uw = ub.clientWidth, uh = ub.clientHeight; if (uw > 0 && uh > 0) { rU.setSize(uw, uh, false); U.uAspect.value = uw / uh; needU = true; }
  }
  let lastMs = 0;
  function render(force) {
    if ((needU || force) && cus.clientWidth > 0) { const t0 = performance.now(); rU.render(sU, camU); lastMs = performance.now() - t0; overlay(); needU = false; }
    if ((need3 || force) && c3.clientWidth > 0) {
      M.skin.visible = !!vis.skin; M.bone.visible = !!vis.bone; M.cart.visible = !!vis.cart; M.lungs.visible = !!vis.lungs; if (M.liver) M.liver.visible = !!vis.liver; if (M.trachea) M.trachea.visible = !!vis.lungs; for (const k of ['aorta', 'pa', 'veins']) M[k].visible = !!vis.vessels;
      { const t = !!WIN[S.win].tee; for (const k of ['bone', 'cart']) { const m = mats[k]; if (m.transparent !== t) { m.transparent = t; m.opacity = t ? 0.16 : 1; m.depthWrite = !t; m.needsUpdate = true; } } }   // V2.6 本頁設定：經食道時骨架畫成半透明，才看得到食道裡的探頭
      const side = Math.sign(PZ.E.dot(cam.position.clone().sub(PZ.O))) || 1; clip.setFromNormalAndCoplanarPoint(PZ.E.clone().multiplyScalar(-side), PZ.O.clone().addScaledVector(PZ.E, side * 0.4));
      for (const k of cutSet) { mats[k].clippingPlanes = vis.cut ? [clip] : []; }
      fan.visible = true; r3.render(sc, cam); need3 = false; }
  }
  const ro = new ResizeObserver(resize); ro.observe($('#stage')); ro.observe($('#usbox')); resize(); stageColor();

  // ---------- 操作 ----------
  const setWin = (w, view) => { const d0 = WIN[S.win].depth || 160, d1 = WIN[w].depth || 160; if (d0 !== d1) S.depth = d1;   // V2.4：新舊聲窗的預設深度不同才改（胸骨旁、心尖互換不動深度）
    S.win = w; S.sx = S.sz = S.rot = S.tilt = S.rock = 0; if (view) setView(w); apply(); };
  $$('[data-win]').forEach((b) => b.onclick = () => setWin(b.dataset.win, true));
  $$('[data-mode]').forEach((b) => b.onclick = () => { S.mode = b.dataset.mode; LS.set('mode', S.mode); apply(); });
  // Slide 走不到的地方（胸壁以外、手臂）不給去：一次退 1 mm 到走得到為止
  const reach = (sx, sz) => { if (WIN[S.win].tee) return true; const r = slideTo(WIN[S.win], sx, sz); return r.got >= r.len - 0.01; };
  for (const k of ['rot', 'tilt', 'rock']) $('#' + k).oninput = (e) => { S[k] = +e.target.value; apply(); };
  for (const k of ['sx', 'sz']) $('#' + k).oninput = (e) => { const o = k === 'sx' ? 'sz' : 'sx', q = (v) => k === 'sx' ? reach(v, S[o]) : reach(S[o], v); let v = +e.target.value; const p = S[k], st = Math.sign(p - v); let n = 0; while (st && !q(v) && n++ < 130) { v += st; if ((p - v) * st <= 0) { v = p; break; } } S[k] = v; apply(); };
  $('#depth').oninput = (e) => { S.depth = +e.target.value * 10; apply(); }; $('#gain').oninput = (e) => { S.gain = +e.target.value; apply(); };
  $('#bsh').onchange = (e) => { S.bsh = +e.target.checked; apply(); }; $('#lsh').onchange = (e) => { S.lsh = +e.target.checked; apply(); }; $('#tint').onchange = (e) => { S.tint = +e.target.checked; apply(); };
  $('#home').onclick = () => setWin(S.win);
  $$('#vis input').forEach((i) => i.onchange = () => { vis[i.dataset.v] = +i.checked; LS.set('vis', vis); apply(); });
  const ray = new THREE.Raycaster(); let drag = null;
  const ndc = (e) => { const r = c3.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); };
  // 游標射線打在探頭所在的皮膚切面上，回傳相對探頭的（往病人左, 往頭側）mm；切面幾乎側對鏡頭時回 null
  const planeUV = (e) => { const sl = PZ.sl, tl = skinT(sl.u, sl.z, sl.ch), t = { n: sl.ch.wv(tl.n), ex: sl.ch.wv(tl.ex), ez: sl.ch.wv(tl.ez) }, pl = new THREE.Plane().setFromNormalAndCoplanarPoint(t.n, PZ.O), b = new V3(); ray.setFromCamera(ndc(e), cam); if (Math.abs(ray.ray.direction.dot(t.n)) < 0.12 || !ray.ray.intersectPlane(pl, b)) return null; b.sub(PZ.O); return new THREE.Vector2(b.dot(t.ex), b.dot(t.ez)); };
  c3.addEventListener('pointerdown', (e) => { if (WIN[S.win].tee) return; probe.updateMatrixWorld(true); ray.setFromCamera(ndc(e), cam); if (!ray.intersectObject(hitBox, false).length) return; oc.enabled = false; drag = { x: e.clientX, y: e.clientY, v: { rot: S.rot, tilt: S.tilt, rock: S.rock }, g: planeUV(e) }; c3.setPointerCapture(e.pointerId); c3.style.cursor = 'grabbing'; e.stopPropagation(); }, true);
  c3.addEventListener('pointermove', (e) => { if (!drag) return; const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    if (S.mode === 'slide') { // 游標落在皮膚切面上哪裡，探頭就沿皮膚往那裡走（保留按下時抓的位置差）
      for (let it = 0; it < 3; it++) { const p = planeUV(e); if (!p) break; if (!drag.g) drag.g = p.clone(); p.sub(drag.g); if (p.length() < 0.3) break; if (p.length() > 30) p.setLength(30);
        let ok = 0; for (const f of [1, 0.5, 0.25]) { const nx = cl(S.sx + p.x * f, -60, 60), nz = cl(S.sz + p.y * f, -60, 60); if (reach(nx, nz)) { S.sx = nx; S.sz = nz; ok = 1; break; } } // 走不到就先走一半、四分之一
        if (!ok) { const nx = cl(S.sx + p.x, -60, 60), nz = cl(S.sz + p.y, -60, 60); if (reach(nx, S.sz)) { S.sx = nx; ok = 1; } else if (reach(S.sx, nz)) { S.sz = nz; ok = 1; } } // 再不行只走單軸（沿邊界滑）
        if (!ok) break; PZ = pose(); } }
    else { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (S.mode === 'rot') S.rot = cl(Math.round(drag.v.rot + dx * 0.5), -180, 180); if (S.mode === 'tilt') S.tilt = cl(Math.round(drag.v.tilt - dy * 0.3), -60, 60); if (S.mode === 'rock') S.rock = cl(Math.round(drag.v.rock + dx * 0.3), -45, 45); }
    apply(); });
  const end = () => { if (!drag) return; drag = null; oc.enabled = true; c3.style.cursor = ''; }; c3.addEventListener('pointerup', end); c3.addEventListener('pointercancel', end);

  // ---------- 兩層重設 ----------
  const S0 = { win: 'plax', mode: 'slide', sx: 0, sz: 0, rot: 0, tilt: 0, rock: 0, depth: 160, gain: 1.25, bsh: 1, lsh: 0, tint: 0 }, V0 = { skin: 1, bone: 1, cart: 1, lungs: 0, vessels: 1, liver: 1, cut: 1, fan: 1 };
  const resetView = () => { S.sx = S.sz = S.rot = S.tilt = S.rock = 0; S.depth = WIN[S.win].depth || 160; S.gain = 1.25; MM.setAng(0); DOP.reset1(); setView(S.win); apply(); };   // 第一層：鏡頭、探頭、深度、增益；開關不動
  const snap = () => ({ S: Object.assign({}, S), vis: Object.assign({}, vis), t: oc.target.toArray(), p: cam.position.toArray(), mm: { on: MM.on, ang: MM.ang }, dop: DOP.state() });
  const restore = (o) => { Object.assign(S, o.S); Object.assign(vis, o.vis); if (o.mm) { MM.set(o.mm.on, true); MM.setAng(o.mm.ang); } if (o.dop) DOP.restore(o.dop); oc.target.fromArray(o.t); cam.position.fromArray(o.p); oc.update(); apply(); };
  const defaults = () => { Object.assign(S, S0); Object.assign(vis, V0); MM.set(false, true); MM.setAng(0); DOP.off(); setView('plax'); apply(); };

  // ---------- 自檢用 ----------
  const NAMES = Object.fromEntries(Object.entries(META.labels).map(([k, v]) => [v, k]));
  window.__lab = { S, WIN, vis, UI, mm: MM, dop: DOP, apply, render, setWin, pose: () => PZ, cam, oc, icsAt, icsAtP, icsName, icsNameP, under, pathScore, skinY, skinN, skinT, onChest, slideTo, CH, dolly, resetView,
    resetAll: () => UI.resetAll(), undo: () => UI.undo(), go: (id) => UI.go(id), labelsNow: () => UI.labelsNow(), ms: () => lastMs,
    census() { const cnt = {}; let tot = 0; for (let i = 0; i < 160; i++) for (let j = 0; j < 160; j++) { const r = (i + 0.5) / 160 * S.depth, th = rad(-45 + 90 * (j + 0.5) / 160), p = PZ.O.clone().addScaledVector(PZ.A, r * Math.cos(th)).addScaledVector(PZ.L, r * Math.sin(th)); const l = BEAT.lab(HV, META.heart, p.x, p.y, p.z); const w = r; cnt[NAMES[l]] = (cnt[NAMES[l]] || 0) + w; tot += w; } const o = {}; for (const k in cnt) o[k] = +(cnt[k] / tot * 100).toFixed(2); return o; },
    where(k) { let sx = 0, sd = 0, n = 0; const id = META.labels[k]; for (let i = 0; i < 200; i++) for (let j = 0; j < 200; j++) { const r = (i + 0.5) / 200 * S.depth, th = rad(-45 + 90 * (j + 0.5) / 200), p = PZ.O.clone().addScaledVector(PZ.A, r * Math.cos(th)).addScaledVector(PZ.L, r * Math.sin(th)); if (BEAT.lab(HV, META.heart, p.x, p.y, p.z) === id) { sx += r * Math.sin(th); sd += r * Math.cos(th); n++; } } return n ? { 畫面橫向mm_右為正: +(sx / n).toFixed(0), 深度mm: +(sd / n).toFixed(0), n } : null; },
    beat: () => BEAT.state(), beatDef: () => ({ N: DEF.N, buildMs: BEAT.buildMs }), beatSet(t, play) { BEAT.seek(t); if (play) BEAT.play(true); if (BEAT.tick(performance.now(), false)) beatApply(); }, U,
    bench(n = 30) { const gl = rU.getContext(), px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { S.rot = i; apply(); rU.render(sU, camU); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); r3.render(sc, cam); r3.getContext().readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const ms = (performance.now() - t0) / n; S.rot = 0; apply(); return +ms.toFixed(1); } };

  $('#info').innerHTML = '胸骨旁：' + icsName(WIN.plax.x, WIN.plax.z) + '・胸骨緣外 ' + WIN.plax.lat.toFixed(0) + ' mm<br>心尖：' + icsNameP(WIN.a4c.O) + (WIN.sc ? '<br>劍突下：上腹部中線（劍突下方）' : '') + (WIN.ssn ? '<br>胸骨上窩：胸骨柄上方的凹陷' : '') + '<br>經食道：食道中段、左心房後面（距門齒約 ' + ((TEE.in0 + TEE.s0) / 10).toFixed(0) + ' cm，本頁設定）' + '<br>開頁下載 ' + ((META.sizes.heart + META.sizes.thorax + META.sizes.meshes) / 1e6).toFixed(1) + ' MB';
  UI.ready({ apply, setWin, setView, viewLerp, faceFan, resetView, snap, restore, defaults, cam, oc, resize, stageColor, reach, dolly, lim: () => LIM[WIN[S.win].tee ? 1 : 0], pose: () => PZ, dirtyU: () => { needU = true; }, dirty3: () => { need3 = true; } });
  // V2.0：時間軸。只在「播放中、頁面看得到、停在模擬器分頁」時推進；暫停時不重畫
  BEAT.bind(); MM.init({ S, HV, TV: TV_, META, lab, pose: () => PZ, sync: mmSync, resize });
  DOP.init({ S, HV, TV: TV_, META, lab, pose: () => PZ, sync: dopSync, resize, B: BEAT });
  const beatOn = () => document.visibilityState === 'visible' && $('#app').dataset.tab === 'sim';
  const beatApply = () => { U.uE.value = BEAT.E; const a = BEAT.oAV(BEAT.t), sl = BEAT.oSL(BEAT.t), v = U.uVa.value; v[0] = v[1] = 1 - a; v[2] = v[3] = sl; needU = need3 = true; BEAT.draw(); if (UI.beatTick) UI.beatTick(); };
  apply(); requestAnimationFrame(function loop(ts) { if (BEAT.tick(ts, beatOn())) beatApply(); if (MM.frame()) needU = true; if (DOP.frame()) needU = true; render(); requestAnimationFrame(loop); }); $('#load').hidden = true;
}
$('#bretry').onclick = boot; boot();
