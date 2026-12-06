'use strict';
// V2.5 Doppler：示意流場、彩色 Doppler 疊圖、PW／CW 頻譜。流場的方向、速度、時間曲線都是本頁設定示意，不是掃描資料、不是臨床量測。
// 流場在資料姿勢（舒張末期）座標定義：取樣點先用 BEAT.undefE 反變形，再用 BEAT.hlV 判斷是不是血池。
// 大血管與心房、右心室流出道：在 2.5 mm 粗格上從瓣膜中心做「只走指定標籤」的最短路徑距離場，流向取梯度；左心室與房室瓣噴流用解析式。
const DOP = (() => {
  // ---------- 流場 ----------
  const ST = 2.5, INF = 65535, DU = 0.1;                                   // 粗格 2.5 mm；距離以 0.1 mm 存 Uint16
  const isIVC = (x, y, z) => z < 1131 ? x < 0 : y < -104 + (z - 1131) * 0.5; // 胸廓體積的血管腔：下腔靜脈或降主動脈（和 ui.js、app.js 著色器同一條分界）
  // 區域：主動脈（含胸廓體積的降主動脈下段 105）、肺動脈、右心房＋體靜脈＋冠狀竇（含下腔靜脈下段 106）、左心房＋肺靜脈、右心室（往肺動脈瓣）
  const REG = [['ao', [10, 14, 105], 14], ['pa', [11, 8], 8], ['ra', [5, 7, 12, 16, 106], 7], ['la', [3, 6, 12], 6], ['rvo', [4, 8], 8]];
  // 速度（cm/s）與時間（ms）：本頁設定示意
  const V = { E: 80, A: 55, tE: 50, tA: 35, lvot: 90, ao: 110, aoFar: 85, rvot: 75, pa: 80, paFar: 65, tr: 250, vein: 25 };
  const bump = (t, a, p, b) => t <= a || t >= b ? 0 : t < p ? Math.sin(Math.PI / 2 * (t - a) / (p - a)) ** 2 : Math.cos(Math.PI / 2 * (t - p) / (b - p)) ** 2;
  const TW = { E: [465, 535, 690], A: [850, 915, 995], S: [95, 190, 378], TR: [45, 230, 430] };
  // 噴流：s0–s1 漸強、sp 之後以 len 衰減；截面＝半徑 core 內等速、外面以 sig 高斯衰減（平頂）；spr＝每 mm 變寬多少；off＝噴流口離瓣膜中心（資料姿勢座標，mm）
  // 三尖瓣逆流口偏心約 6 mm（示意，本頁設定）：落在「右心室為主的四腔」掃描面上，右心室流入、短軸大血管層也切得到
  const JET = { mv: { s0: -6, s1: 11, lo: 0.62, sp: 12, len: 45, core: 7, sig: 5, spr: 0.15 }, tv: { s0: -6, s1: 10, lo: 0.62, sp: 10, len: 40, core: 8, sig: 5, spr: 0.15 }, tr: { s0: -3, s1: 1.5, lo: 0, sp: 0, len: 34, core: 0, sig: 3.2, spr: 0.14, off: [0.3, -2.1, 5.8] } };
  let F = null, ENV = null, VAL = null;
  const sm = (a, b, x) => { const f = Math.max(0, Math.min(1, (x - a) / (b - a))); return f * f * (3 - 2 * f); };

  function dijkstra(mask, bit, N, seed) {
    const [Nx, Ny, Nz] = N, NN = Nx * Ny * Nz, d = new Float64Array(NN).fill(Infinity), sxy = Nx * Ny; // 要用 Float64：Float32 會讓堆裡的值和陣列裡的值差一個捨入，格子被跳過或重複展開
    let s0 = -1, best = 1e9; const [ci, cj, ck] = seed;
    for (let dk = -4; dk <= 4; dk++) for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = ci + di, j = cj + dj, k = ck + dk; if (i < 0 || j < 0 || k < 0 || i >= Nx || j >= Ny || k >= Nz) continue; const id = i + Nx * (j + Ny * k), r = di * di + dj * dj + dk * dk; if ((mask[id] & bit) && r < best) { best = r; s0 = id; } }
    if (s0 < 0) return { d, n: 0 };
    const hd = [], hi = []; let n = 0;
    const push = (dd, id) => { let c = hd.length; hd.push(dd); hi.push(id); while (c > 0) { const p = (c - 1) >> 1; if (hd[p] <= dd) break; hd[c] = hd[p]; hi[c] = hi[p]; c = p; } hd[c] = dd; hi[c] = id; };
    const pop = () => { const top = hi[0], ld = hd.pop(), li = hi.pop(), L = hd.length; if (L) { let c = 0; for (;;) { let a = 2 * c + 1; if (a >= L) break; if (a + 1 < L && hd[a + 1] < hd[a]) a++; if (hd[a] >= ld) break; hd[c] = hd[a]; hi[c] = hi[a]; c = a; } hd[c] = ld; hi[c] = li; } return top; };
    const nb = []; for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj || dk) nb.push([di, dj, dk, ST * Math.hypot(di, dj, dk)]);
    d[s0] = Math.sqrt(best) * ST; push(d[s0], s0);
    while (hd.length) { const dd = hd[0], id = pop(); if (dd > d[id]) continue; n++; const i = id % Nx, j = Math.floor(id / Nx) % Ny, k = Math.floor(id / sxy);
      for (const [di, dj, dk, w] of nb) { const a = i + di, b = j + dj, c = k + dk; if (a < 0 || b < 0 || c < 0 || a >= Nx || b >= Ny || c >= Nz) continue; const jd = a + Nx * (b + Ny * c); if (!(mask[jd] & bit)) continue; const nd = dd + w; if (nd < d[jd]) { d[jd] = nd; push(nd, jd); } } }
    return { d, n };
  }
  function gradient(d, N) {
    const [Nx, Ny, Nz] = N, NN = Nx * Ny * Nz, str = [1, Nx, Nx * Ny], dim = [Nx, Ny, Nz]; let g = new Float32Array(NN * 3);
    for (let id = 0; id < NN; id++) { const c = d[id]; if (c === Infinity) continue; const co = [id % Nx, Math.floor(id / Nx) % Ny, Math.floor(id / str[2])]; let l = 0;
      for (let ax = 0; ax < 3; ax++) { const a = co[ax] + 1 < dim[ax] ? d[id + str[ax]] : Infinity, b = co[ax] > 0 ? d[id - str[ax]] : Infinity; const v = a < Infinity && b < Infinity ? (a - b) / 2 : a < Infinity ? a - c : b < Infinity ? c - b : 0; g[3 * id + ax] = v; l += v * v; }
      l = Math.sqrt(l) || 1; for (let ax = 0; ax < 3; ax++) g[3 * id + ax] /= l; }
    for (let it = 0; it < 3; it++) { const o = new Float32Array(NN * 3); // 梯度平滑：和六個鄰格平均
      for (let id = 0; id < NN; id++) { if (d[id] === Infinity) continue; const co = [id % Nx, Math.floor(id / Nx) % Ny, Math.floor(id / str[2])]; let x = g[3 * id], y = g[3 * id + 1], z = g[3 * id + 2];
        for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const cc = co[ax] + s; if (cc < 0 || cc >= dim[ax]) continue; const jd = id + s * str[ax]; if (d[jd] === Infinity) continue; x += g[3 * jd]; y += g[3 * jd + 1]; z += g[3 * jd + 2]; }
        const l = Math.hypot(x, y, z) || 1; o[3 * id] = x / l; o[3 * id + 1] = y / l; o[3 * id + 2] = z / l; }
      g = o; }
    const g8 = new Int8Array(NN * 3), d16 = new Uint16Array(NN);
    for (let id = 0; id < NN; id++) { d16[id] = d[id] === Infinity ? INF : Math.min(INF - 1, Math.round(d[id] / DU)); for (let q = 0; q < 3; q++) g8[3 * id + q] = Math.round(g[3 * id + q] * 127); }
    return { d: d16, g: g8 };
  }
  // env＝{ HV, gh, TV, gt, lab, B }（B＝BEAT）。第一次用到 Doppler 才建（約數百 ms）
  function build(env) {
    const t0 = Date.now(), { HV, gh, TV, gt, lab, B } = env; ENV = env;
    const lo = gh.o.slice(), hi = gh.o.map((v, i) => v + gh.n[i] * gh.s);
    { const [nx, ny, nz] = gt.n; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const row = nx * (j + ny * k); for (let i = 0; i < nx; i++) if (TV[row + i] === 105) { const p = [gt.o[0] + (i + 0.5) * gt.s, gt.o[1] + (j + 0.5) * gt.s, gt.o[2] + (k + 0.5) * gt.s]; for (let q = 0; q < 3; q++) { if (p[q] - 3 < lo[q]) lo[q] = p[q] - 3; if (p[q] + 3 > hi[q]) hi[q] = p[q] + 3; } } } }
    const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / ST) + 1), [Nx, Ny, Nz] = N, NN = Nx * Ny * Nz;
    const cls = (x, y, z) => { const h = lab(HV, gh, x, y, z); if (h) return h; return lab(TV, gt, x, y, z) === 105 ? (isIVC(x, y, z) ? 106 : 105) : 0; };
    const bc = new Uint8Array(256), bo = new Uint8Array(256); // 格心用 bc；±1 mm 六個偏移用 bo（靜脈 12 只看格心，免得左右兩邊的靜脈連在一起）
    REG.forEach(([, set], r) => { for (const l of set) { bc[l] |= 1 << r; if (l !== 12) bo[l] |= 1 << r; } });
    const mask = new Uint8Array(NN), OFF = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let k = 0; k < Nz; k++) for (let j = 0; j < Ny; j++) for (let i = 0; i < Nx; i++) { const x = lo[0] + ST * i, y = lo[1] + ST * j, z = lo[2] + ST * k; let m = bc[cls(x, y, z)]; for (const [a, b, c] of OFF) m |= bo[cls(x + a, y + b, z + c)]; mask[i + Nx * (j + Ny * k)] = m; }
    VAL = {}; for (const k of [6, 7, 14, 8]) VAL[k] = B.FIT.valves[k];
    for (const [k, vk] of [['mv', 6], ['tv', 7], ['tr', 7]]) { const J = JET[k]; if (J.off) J.c = VAL[vk].c.map((v, i) => v + J.off[i]); }
    const f = { lo, N, ms: 0, n: {} };
    REG.forEach(([name, , vk], r) => { const c = VAL[vk].c, seed = [0, 1, 2].map((q) => Math.round((c[q] - lo[q]) / ST)), dj = dijkstra(mask, 1 << r, N, seed); f[name] = gradient(dj.d, N); f[name].c = c; f.n[name] = dj.n; });
    f.ms = Date.now() - t0; F = f; return f;
  }
  // 三線性取樣（只用走得到的格）：寫進 o＝[gx, gy, gz, 距離 mm]，走不到回 false
  const SO = [0, 0, 0, 0];
  function samp(fl, x, y, z) {
    const N = F.N, fx = (x - F.lo[0]) / ST, fy = (y - F.lo[1]) / ST, fz = (z - F.lo[2]) / ST; if (fx < 0 || fy < 0 || fz < 0 || fx > N[0] - 1 || fy > N[1] - 1 || fz > N[2] - 1) return false;
    const i = Math.min(N[0] - 2, Math.floor(fx)), j = Math.min(N[1] - 2, Math.floor(fy)), k = Math.min(N[2] - 2, Math.floor(fz)), a = fx - i, b = fy - j, c = fz - k; let sw = 0, sd = 0, gx = 0, gy = 0, gz = 0;
    for (let dk = 0; dk < 2; dk++) for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const id = i + di + N[0] * (j + dj + N[1] * (k + dk)), dd = fl.d[id]; if (dd === INF) continue; const w = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? c : 1 - c) + 1e-4; sw += w; sd += w * dd; gx += w * fl.g[3 * id]; gy += w * fl.g[3 * id + 1]; gz += w * fl.g[3 * id + 2]; }
    if (!sw) return false; const l = Math.hypot(gx, gy, gz) || 1; SO[0] = gx / l; SO[1] = gy / l; SO[2] = gz / l; SO[3] = sd / sw * DU; return true;
  }
  // 沿距離場梯度流：sgn＝+1 離開瓣膜、−1 流向瓣膜；mag(d) 給大小。走不到的格用直線方向
  function along(fl, q, sgn, mag, o) {
    let gx, gy, gz, d;
    if (samp(fl, q[0], q[1], q[2])) { gx = SO[0]; gy = SO[1]; gz = SO[2]; d = SO[3]; }
    else { gx = q[0] - fl.c[0]; gy = q[1] - fl.c[1]; gz = q[2] - fl.c[2]; d = Math.hypot(gx, gy, gz) || 1; gx /= d; gy /= d; gz /= d; }
    const m = sgn * mag(d); o[0] += m * gx; o[1] += m * gy; o[2] += m * gz;
  }
  // 噴流：從瓣膜中心（加 off）沿 sgn·n 射出
  function jet(q, Vv, sgn, vpk, J, o) {
    if (vpk < 0.5) return; const n = Vv.n, c = J.c || Vv.c, dx = q[0] - c[0], dy = q[1] - c[1], dz = q[2] - c[2], s = sgn * (dx * n[0] + dy * n[1] + dz * n[2]); if (s < J.s0) return;
    const rx = dx - sgn * s * n[0], ry = dy - sgn * s * n[1], rz = dz - sgn * s * n[2], rho = Math.hypot(rx, ry, rz), sg = J.sig + J.spr * Math.max(0, s), re = Math.max(0, rho - J.core), wr = Math.exp(-re * re / (2 * sg * sg)); if (wr < 0.02) return;
    const far = Math.max(0, s - J.sp) / J.len, m = vpk * wr * (J.lo + (1 - J.lo) * sm(J.s0, J.s1, s)) / (1 + far * far), k = rho > 1e-3 ? J.spr * rho / sg / rho : 0;
    let ux = sgn * n[0] + k * rx, uy = sgn * n[1] + k * ry, uz = sgn * n[2] + k * rz; const l = Math.hypot(ux, uy, uz); o[0] += m * ux / l; o[1] += m * uy / l; o[2] += m * uz / l;
  }
  // 某一時刻的參數（每幀算一次）
  function at(t) { const B = ENV.B, E = bump(t, ...TW.E), A = bump(t, ...TW.A), S = bump(t, ...TW.S);
    return { t, e: B.e(t), oa: B.oAV(t), os: B.oSL(t), S, mv: V.E * E + V.A * A, tv: V.tE * E + V.tA * A, tr: V.tr * bump(t, ...TW.TR), vw: 0.15 + 0.6 * S + 0.7 * E }; }
  // 資料姿勢座標 q、標籤 h（BEAT.hlV 的結果；胸廓體積的血管腔傳 105／106）→ o＝速度向量（cm/s）。不是血池回 false
  function vel(q, h, w, o) {
    o[0] = o[1] = o[2] = 0;
    switch (h) {
      // 左心室收縮：瞄準主動脈瓣口後方 10 mm（靠近瓣口時方向才順著流出道，不會全部擠向瓣膜中心）
      case 2: { jet(q, VAL[6], 1, w.mv, JET.mv, o); if (w.S > 0.005) { const c = VAL[14].c, n = VAL[14].n, dx = c[0] + 10 * n[0] - q[0], dy = c[1] + 10 * n[1] - q[1], dz = c[2] + 10 * n[2] - q[2], d = Math.hypot(dx, dy, dz) || 1, dc = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]), m = V.lvot * w.S / (1 + (dc / 22) ** 2) / d; o[0] += m * dx; o[1] += m * dy; o[2] += m * dz; } return true; }
      case 3: along(F.la, q, -1, (d) => w.mv * 0.65 / (1 + (d / 14) ** 2) + 10 * w.vw, o); return true;
      // 右心室收縮：遠處沿 rvo 距離場走，靠近肺動脈瓣（18–40 mm 內漸變）改瞄準瓣口後方 10 mm，流出道內方向才穩
      case 4: { jet(q, VAL[7], 1, w.tv, JET.tv, o); if (w.S > 0.005) { const c = VAL[8].c, n = VAL[8].n, dc = Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]), k = sm(18, 40, dc); let dx = c[0] + 10 * n[0] - q[0], dy = c[1] + 10 * n[1] - q[1], dz = c[2] + 10 * n[2] - q[2]; const d = Math.hypot(dx, dy, dz) || 1; dx /= d; dy /= d; dz /= d;
        if (k > 0 && samp(F.rvo, q[0], q[1], q[2])) { dx = (1 - k) * dx - k * SO[0]; dy = (1 - k) * dy - k * SO[1]; dz = (1 - k) * dz - k * SO[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; }
        const m = V.rvot * w.S / (1 + (dc / 25) ** 2); o[0] += m * dx; o[1] += m * dy; o[2] += m * dz; } return true; }
      case 5: case 16: along(F.ra, q, -1, (d) => w.tv * 0.65 / (1 + (d / 14) ** 2) + 10 * w.vw, o); jet(q, VAL[7], -1, w.tr, JET.tr, o); return true;
      case 10: case 105: if (w.S > 0.005) along(F.ao, q, 1, (d) => w.S * (V.aoFar + (V.ao - V.aoFar) / (1 + (d / 30) ** 2)), o); return true;
      case 11: if (w.S > 0.005) along(F.pa, q, 1, (d) => w.S * (V.paFar + (V.pa - V.paFar) / (1 + (d / 30) ** 2)), o); return true;
      case 12: { const ra = samp(F.ra, q[0], q[1], q[2]), dr = ra ? SO[3] : 1e9, la = samp(F.la, q[0], q[1], q[2]), dl = la ? SO[3] : 1e9; along(dr <= dl ? F.ra : F.la, q, -1, () => V.vein * w.vw, o); return true; }
      case 106: along(F.ra, q, -1, () => V.vein * w.vw, o); return true;
    }
    return false;
  }
  // 世界座標 p（目前姿勢）在時刻參數 w 的速度：回傳標籤（0＝不是血池），速度寫進 o
  const Q = [0, 0, 0];
  function flow(px, py, pz, w, o) {
    const { HV, gh, TV, gt, lab, B } = ENV, q = B.undefE(px, py, pz, w.e); let h = B.hlV(HV, gh, q, w.oa, w.os);
    if (!h) { if (lab(TV, gt, px, py, pz) !== 105) return 0; h = isIVC(px, py, pz) ? 106 : 105; Q[0] = px; Q[1] = py; Q[2] = pz; return vel(Q, h, w, o) ? h : 0; }
    return vel(q, h, w, o) ? h : 0;
  }

  // ---------- 取樣（純函式，node 可以量）----------
  // 波束幾何：P＝{ O, A, L }（陣列：探頭位置、掃描面的中軸與側向單位向量）；ang＝掃描面內離中軸的角度（度）；點＝O + r·(cos·A + sin·L)
  const C0 = 1540, F0 = 2.5e6;                                              // 聲速 m/s、發射頻率 Hz（本頁設定）
  const nyq = (r) => 100 * C0 * C0 / (8 * F0 * Math.max(20, r) / 1000);     // PW 在深度 r（mm）量得到的最高流速（cm/s）：PRF＝c/2d，v＝c·PRF/4f0
  const dirOf = (P, ang) => { const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c * P.A[0] + s * P.L[0], c * P.A[1] + s * P.L[1], c * P.A[2] + s * P.L[2], -s * P.A[0] + c * P.L[0], -s * P.A[1] + c * P.L[1], -s * P.A[2] + c * P.L[2]]; };
  const VO = [0, 0, 0], BV = [0, 0];
  // 一點沿波束的速度分量（cm/s，＋朝向探頭）寫進 BV[0]、速率寫進 BV[1]；不是血池回 false。lat＝掃描面內垂直波束的偏移（mm）
  function beamV(P, d, r, lat, w) { const h = flow(P.O[0] + r * d[0] + lat * d[3], P.O[1] + r * d[1] + lat * d[4], P.O[2] + r * d[2] + lat * d[5], w, VO); if (!h) return false; BV[0] = -(VO[0] * d[0] + VO[1] * d[1] + VO[2] * d[2]); BV[1] = Math.hypot(VO[0], VO[1], VO[2]); return true; }
  const NC = 100, GATE = [-2, 0, 2], LATS = [-1.5, 0, 1.5];                 // 每拍 100 欄；PW 取樣容積：沿波束 4 mm × 側向 3 mm，共 9 點
  // 量測：收縮期（40–440 ms）最高速與 VTI；舒張期 E（440–780 ms）、A（800 ms 之後，和 E 同方向）
  function measure(cols, T) {
    const dt = T / cols.length / 1000, pick = (a, b, sg) => { let best = null; for (const c of cols) { if (c.t < a || c.t >= b) continue; for (const s of sg) { const v = s > 0 ? c.hi : c.lo; if (!best || Math.abs(v) > Math.abs(best.v)) best = { v, t: c.t, cos: s > 0 ? c.cHi : c.cLo, r: s > 0 ? c.rHi : c.rLo, s }; } } return best; };
    const S = pick(40, 440, [1, -1]), E = pick(440, 780, [1, -1]), A = E ? pick(800, T, [E.s]) : null; let vti = 0;
    if (S) for (const c of cols) if (c.t >= 40 && c.t < 440) vti += Math.abs(S.s > 0 ? c.hi : c.lo) * dt;
    return { S, E, A, vti };
  }
  // 一個心跳週期的頻譜資料。mode 'pw'：取樣容積在深度 r；'cw'：整條線每 2 mm 一點，到 depth
  function trace(P, ang, mode, r, depth) {
    const d = dirOf(P, ang), T = ENV.B.T, cols = [];
    for (let i = 0; i < NC; i++) { const t = i * T / NC, w = at(t), vs = []; let hi = 0, lo = 0, cHi = 0, cLo = 0, rHi = 0, rLo = 0;
      const add = (rr, lt) => { if (!beamV(P, d, rr, lt, w)) return; const v = BV[0]; vs.push(v); if (v > hi) { hi = v; cHi = v / BV[1]; rHi = rr; } if (v < lo) { lo = v; cLo = v / BV[1]; rLo = rr; } };
      if (mode === 'cw') for (let rr = 6; rr <= depth; rr += 2) add(rr, 0); else for (const a of GATE) for (const b of LATS) add(r + a, b);
      cols.push({ t, vs, hi, lo, cHi, cLo, rHi, rLo }); }
    return { mode, ang, r, depth, cols, nyq: mode === 'pw' ? nyq(r) : 0, m: measure(cols, T) };
  }

  const D = { V, TW, JET, ST, build, at, vel, flow, samp: (name, x, y, z) => samp(F[name], x, y, z) ? SO.slice() : null, field: () => F, ready: () => !!F, nyq, dirOf, beamV, trace, measure, NC };
  // ---------- 頁面端：彩色疊圖、PW／CW 頻譜、取樣點、預設位置、讀數 ----------
  // 下面的函式只在瀏覽器裡呼叫（node 載入時不碰 document）。MM、UI 是全域 const；心跳時鐘從 ctx.B 拿。
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
  const FONT = 'system-ui, -apple-system, "PingFang TC", sans-serif', GRN = '#6fe07f', GOLD = '#f0c040', NOV = -32768, CS = 1.5;   // CS＝彩色格子 mm
  let C = null, tr = null, sStale = true, rng = [-100, 100], sCan = null, stat = null, statKey = '', cv = null, drag = false, drawer = '', pKey = '', mmAria = '';
  let cKey = '', cFr = [], cCan = null;
  D.color = false; D.spec = ''; D.ang = 0; D.r = 90; D.box = 1; D.cn = 60; D.base = 0; D.pid = '';
  D.HALF = 44; D.CNS = [40, 60, 80]; D.BOX = [[12, 36], [18, 52], [26, 72]];   // 色階上限 cm/s；色框：半角（度）、沿波束長度（mm）
  // 五個預設位置（切面、游標線角度、取樣深度都是本頁設定；數字在 node 用 tools/dop_trace.js 量過）
  D.PRE = {
    mv: { n: '二尖瓣流入', m: 'pw', v: 'a4c', a: 7, r: 88 },
    lvot: { n: '左心室流出道', m: 'pw', v: 'a5c', a: -11.8, r: 103 },
    av: { n: '主動脈瓣', m: 'cw', v: 'a5c', a: -13, r: 112 },
    tr: { n: '三尖瓣逆流', m: 'cw', v: 'a4c-rv', a: -17, r: 100 },
    rvot: { n: '右心室流出道／肺動脈瓣', m: 'pw', v: 'psax-gv', a: 33, r: 72 }
  };
  const SET = '<span class="set">本頁設定</span>';
  const HOW = {
    pw: 'PW 量某一個深度（取樣容積）的流速。慣例上朝向探頭的血流畫在基線上方，遠離的畫在下方。流速造成的頻移超過 PRF 的一半（Nyquist 上限）就會混疊；基線可以上下移，讓訊號放到最大又不混疊（ASE 2019）。',
    cw: 'CW 連續發射與接收，用來量高流速，沒有 Nyquist 上限；限制是分不出速度來自這條線上的哪個深度（ASE 2019）。',
    ang: '波束和血流平行時量到的流速最大，偏離時依夾角的 cosine 減少；夾 20° 只少 6%。先用彩色 Doppler 找血流方向再對線；ASE 2019 不建議在心臟超音波用角度校正。',
    set: SET + '：流場的方向、速度、時間曲線都是示意；Nyquist 上限用 2.5 MHz、聲速 1540 m/s、PRF＝c/2d 算；PW 取樣容積沿波束 4 mm、側向 3 mm；頻譜的亮度與寬度是示意；θ、cos θ 與 CW 最高速的深度是模擬器才看得到的。',
    mv: '二尖瓣流入：心尖四腔，1–3 mm 的 PW 取樣容積放在打開的二尖瓣葉尖、偏外側壁（血流平常朝這個方向）；記錄 E（舒張早期）與 A（心房收縮）的峰值流速和 deceleration time（ASE 2019）。' + SET + '：這裡不量 deceleration time。',
    lvot: '左心室流出道：心尖五腔或心尖長軸，PW 取樣容積放在流出道中央、主動脈瓣近端約 5 mm。頻譜應該窄、上升快，收縮末期有一個 click 結束訊號；頻譜變寬表示太靠近瓣膜、要重放。量峰值流速並描出 VTI（ASE 2019）。',
    av: '主動脈瓣：量完左心室流出道之後，用 CW 量主動脈流速；描頻譜得到峰值流速與 VTI（ASE 2019 另列峰值與平均壓差，這裡不算）。和左心室流出道 PW 對照：同一條線上 CW 取到的是最高速。',
    tr: '三尖瓣逆流：有逆流時用 CW 取最高逆流流速，用來評估右心室收縮壓；胸骨旁長軸、短軸、心尖四腔、右心室為主的四腔、劍突下四腔都可以取，報告訊號好、流速最高的那個切面（ASE 2019）。' + SET + '：模型放一道輕微逆流當示意，逆流口偏心 6 mm；預設切面用右心室為主的四腔，因為這個模型的心尖四腔掃描面切不到三尖瓣口。',
    rvot: '右心室流出道：在胸骨旁長軸或短軸看，選波束最平行血流的切面；PW 取樣容積（4–5 mm）放在流出道中央、肺動脈瓣近端 5–10 mm。正常波形朝下、在收縮期；量峰值流速與 VTI（ASE 2019）。' + SET + '：這個模型的胸骨旁切面對肺動脈瓣口幾乎垂直，預設取樣點改放在肺動脈幹內（瓣的遠端）。'
  };
  const poseKey = () => { const S = C.S; return [S.win, S.sx, S.sz, S.rot, S.tilt, S.rock, S.depth].join(); };
  const getP = () => { const p = C && C.pose(); return p ? { O: [p.O.x, p.O.y, p.O.z], A: [p.A.x, p.A.y, p.A.z], L: [p.L.x, p.L.y, p.L.z] } : null; };
  const ensure = () => { if (!F && C) build({ HV: C.HV, gh: C.META.heart, TV: C.TV, gt: C.META.thorax, lab: C.lab, B: C.B }); return !!F; };
  const mmOn = () => typeof MM !== 'undefined' && MM.on;
  const save = () => { try { localStorage.setItem('echosim.dop', JSON.stringify({ c: D.color ? 1 : 0, s: D.spec })); } catch (er) { /* 無 localStorage */ } };
  const tx = (c, s, x, y, col) => { c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };

  // ---- 彩色 Doppler：色框（扇形子區）內每 1.5 mm 一格取沿波束分量；依心跳幀（20 ms）快取，姿勢或色框變了清掉 ----
  const ramp = (u, o, q) => { const a = Math.abs(u), hi = Math.round(110 + 145 * Math.min(1, a * 1.7)), g = a > 0.5 ? Math.round((a - 0.5) * 2 * 235) : 0; if (u > 0) { o[q] = hi; o[q + 1] = g; o[q + 2] = 0; } else { o[q] = 0; o[q + 1] = g; o[q + 2] = hi; } };
  function boxGeo() { const dp = C.S.depth, [ha, len] = D.BOX[D.box], ac = clamp(D.ang, -45 + ha, 45 - ha), r0 = clamp(D.r - len / 2, 6, Math.max(6, dp - len)), r1 = Math.min(dp, r0 + len); return { a0: (ac - ha) * RAD, a1: (ac + ha) * RAD, r0, r1 }; }
  D.overlayColor = (c, w, h, k, y0) => {
    if (!D.color || !C || !F) return; const P = getP(); if (!P) return;
    const { a0, a1, r0, r1 } = boxGeo(), s0 = Math.sin(a0), s1 = Math.sin(a1), c0 = Math.cos(a0), c1 = Math.cos(a1);
    const x0 = Math.min(r0 * s0, r1 * s0), x1 = Math.max(r0 * s1, r1 * s1), z0 = r0 * Math.min(c0, c1), z1 = r1 * (a0 < 0 && a1 > 0 ? 1 : Math.max(c0, c1)), nx = Math.max(1, Math.ceil((x1 - x0) / CS)), nz = Math.max(1, Math.ceil((z1 - z0) / CS));
    const key = [poseKey(), a0, r0, r1].join(); if (key !== cKey) { cKey = key; cFr = []; }
    const fi = Math.floor(C.B.t / 20) % 50; let fr = cFr[fi];
    if (!fr) { fr = cFr[fi] = new Int16Array(nx * nz); const wv = at(fi * 20), O = P.O, A = P.A, L = P.L;
      for (let j = 0, q = 0; j < nz; j++) for (let i = 0; i < nx; i++, q++) { const x = x0 + (i + 0.5) * CS, z = z0 + (j + 0.5) * CS, r = Math.hypot(x, z), a = Math.atan2(x, z);
        if (r < r0 || r > r1 || a < a0 || a > a1) { fr[q] = NOV; continue; }
        const hh = flow(O[0] + z * A[0] + x * L[0], O[1] + z * A[1] + x * L[1], O[2] + z * A[2] + x * L[2], wv, VO);
        fr[q] = hh ? Math.round(-10 * ((VO[0] * A[0] + VO[1] * A[1] + VO[2] * A[2]) * z + (VO[0] * L[0] + VO[1] * L[1] + VO[2] * L[2]) * x) / r) : NOV; } }
    cCan = cCan || document.createElement('canvas'); if (cCan.width !== nx || cCan.height !== nz) { cCan.width = nx; cCan.height = nz; }
    const g = cCan.getContext('2d'), im = g.createImageData(nx, nz), d = im.data, N = D.cn;
    // |v| < 5 cm/s 不上色（壁濾波）；超過色階上限就折返（混疊）
    for (let q = 0; q < fr.length; q++) { if (fr[q] === NOV) continue; const v = fr[q] / 10, av = Math.abs(v); if (av < 5) continue; const u = (((v + N) % (2 * N)) + 2 * N) % (2 * N) - N; ramp(u / N, d, q * 4); d[q * 4 + 3] = av < 9 ? Math.round(215 * (av - 5) / 4) : 215; }
    g.putImageData(im, 0, 0);
    const X = (r, a) => w / 2 + r * Math.sin(a) * k, Y = (r, a) => y0 + r * Math.cos(a) * k, path = () => { c.beginPath(); c.moveTo(X(r0, a0), Y(r0, a0)); c.lineTo(X(r1, a0), Y(r1, a0)); c.arc(w / 2, y0, r1 * k, Math.PI / 2 - a0, Math.PI / 2 - a1, true); c.lineTo(X(r0, a1), Y(r0, a1)); c.arc(w / 2, y0, r0 * k, Math.PI / 2 - a1, Math.PI / 2 - a0, false); c.closePath(); };
    c.save(); path(); c.clip(); c.imageSmoothingEnabled = true; c.drawImage(cCan, w / 2 + x0 * k, y0 + z0 * k, nx * CS * k, nz * CS * k); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; path(); c.stroke();
  };
  // 色條圖例與 PW／CW 游標線（畫在標名之後）
  D.overlay = (c, w, h, k, y0) => {
    if (!C) return;
    if (D.color) { const x = 8, y = w < 420 ? 58 : 40, bh = Math.round(Math.min(60, h * 0.24)), N = D.cn, o = [0, 0, 0];
      for (let j = 0; j < bh; j++) { const u = 1 - 2 * (j + 0.5) / bh; ramp(u, o, 0); c.fillStyle = Math.abs(u) < 0.08 ? '#000' : `rgb(${o[0]},${o[1]},${o[2]})`; c.fillRect(x, y + j, 9, 1.3); }
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.strokeRect(x - 0.5, y - 0.5, 10, bh + 1);
      c.font = '10px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle'; const nar = w < 420;   // 窄畫面圖例縮短，少和構造標名相疊；紅藍看色條本身
      tx(c, '＋' + N + (nar ? '　朝向探頭' : '　紅＝朝向探頭'), x + 14, y + 5, '#e8edf3'); tx(c, '−' + N + (nar ? '　遠離探頭' : ' cm/s　藍＝遠離探頭'), x + 14, y + bh - 5, '#e8edf3'); c.textBaseline = 'alphabetic'; }
    if (D.spec) { const a = D.ang * RAD, sx = Math.sin(a) * k, sy = Math.cos(a) * k, x0 = w / 2, dp = C.S.depth, px = x0 + D.r * sx, py = y0 + D.r * sy;
      c.strokeStyle = GRN; c.lineWidth = 1.5; c.setLineDash(D.spec === 'cw' ? [] : [6, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + dp * sx, y0 + dp * sy); c.stroke(); c.setLineDash([]);
      if (D.spec === 'pw') { const g = Math.max(2 * k, 4), nx = Math.cos(a), ny = -Math.sin(a); c.lineWidth = 2;   // 取樣容積：兩條短橫線
        for (const q of [-g, g]) { const gx = px + q * Math.sin(a), gy = py + q * Math.cos(a); c.beginPath(); c.moveTo(gx - 7 * nx, gy - 7 * ny); c.lineTo(gx + 7 * nx, gy + 7 * ny); c.stroke(); } }
      else { c.lineWidth = 1.5; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(px, py, 5, 0, 7); c.fill(); c.stroke(); }
      c.font = '600 10px ' + FONT; c.textAlign = px > w - 40 ? 'right' : 'left'; c.textBaseline = 'middle'; tx(c, D.spec.toUpperCase(), px + (px > w - 40 ? -12 : 12), py, GRN); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; }
  };

  // ---- 頻譜 ----
  function setRange() { const b = 0.6 * D.base; let ph = 0, pl = 0; for (const c of tr.cols) { if (c.hi > ph) ph = c.hi; if (c.lo < pl) pl = c.lo; }
    let N; if (tr.mode === 'pw') N = tr.nyq; else { const need = Math.max(ph / (1 - b), -pl / (1 + b), 60) * 1.12; N = [100, 150, 200, 300, 400, 600].find((s) => s >= need) || 800; }
    rng = [-N * (1 + b), N * (1 - b)]; tr.N = N; tr.al = tr.mode === 'pw' && (ph > rng[1] || pl < rng[0]); }
  // 頻譜影像：每欄一個速度直方圖。PW＝取樣容積內 9 點（窄帶），超過顯示範圍折返；CW＝整條線，從基線填到峰值
  function specImg() { const [bot, top] = rng, NB = 128, span = top - bot, pw = tr.mode === 'pw', hist = new Float32Array(NB), row = (v) => (top - v) / span * NB;
    sCan = sCan || document.createElement('canvas'); sCan.width = NC; sCan.height = NB; const g = sCan.getContext('2d'), im = g.createImageData(NC, NB), d = im.data;
    for (let i = 0; i < NC; i++) { hist.fill(0); const c = tr.cols[i];
      for (let v of c.vs) { if (Math.abs(v) < 4) continue; if (pw) v = bot + (((v - bot) % span) + span) % span; else if (v > top || v < bot) continue;
        const y = row(v), sg = Math.max(1.3, (0.04 * Math.abs(v) + 2.5) / span * NB), wt = pw ? 0.3 : 0.5; for (let j = Math.max(0, Math.floor(y - 3 * sg)); j <= Math.min(NB - 1, Math.ceil(y + 3 * sg)); j++) hist[j] += wt * Math.exp(-((j + 0.5 - y) ** 2) / (2 * sg * sg)); }
      if (!pw) { const yz = row(0); for (const pk of [c.hi, c.lo]) { if (Math.abs(pk) < 4) continue; const a = Math.min(yz, row(pk)), b = Math.max(yz, row(pk)); for (let j = Math.max(0, Math.floor(a)); j < Math.min(NB, b); j++) hist[j] += 0.3; } }
      for (let j = 0; j < NB; j++) { const q = (j * NC + i) * 4, n = 0.7 + 0.3 * ((((i * 73856093) ^ (j * 19349663)) >>> 0) % 997) / 997, u = Math.round(255 * Math.min(1, hist[j]) ** 0.7 * n); d[q] = u; d[q + 1] = u; d[q + 2] = Math.round(u * 0.96); d[q + 3] = 255; } }
    g.putImageData(im, 0, 0); }
  const lay = (w, h) => { const T = C.B.T, mob = w < 360, xl = 22, xr = w - (mob ? 60 : 72), bh = 13, eh = mob ? 24 : 30, yb = h - 13, ye0 = yb - eh, yi0 = bh + 2, yi1 = ye0 - 3; return { mob, xl, xr, bh, eh, yb, ye0, yi0, yi1, X: (tt) => xl + tt / (2 * T) * (xr - xl) }; };   // 和 mmode.js 的 lay() 同一組幾何
  const shown = () => { const m = tr.m, S = m.S && Math.abs(m.S.v) >= 12 ? m.S : null, E = m.E && Math.abs(m.E.v) >= 12 ? m.E : null, A = E && m.A && Math.abs(m.A.v) >= 8 ? m.A : null; return { S, E, A }; };
  const inR = (x) => x.v <= rng[1] && x.v >= rng[0];
  function drawStatic(w, h, dpr) { const B = C.B; stat = stat || document.createElement('canvas'); stat.width = Math.round(w * dpr); stat.height = Math.round(h * dpr);
    const c = stat.getContext('2d'), css = getComputedStyle(document.documentElement), V = (k) => css.getPropertyValue(k).trim() || '#888', T = B.T, ES = B.ES, o = lay(w, h), { xl, xr, bh, yb, ye0, yi0, yi1, X } = o, [bot, top] = rng, Y = (v) => yi0 + (top - v) / (top - bot) * (yi1 - yi0), pw = tr.mode === 'pw';
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.textBaseline = 'middle';
    const col = { s: V('--acc'), r: V('--dim'), a: V('--gold'), d: V('--dim') }, alp = { s: 0.28, r: 0.16, a: 0.3, d: 0.07 }; c.font = '10px ' + FONT; c.textAlign = 'center';
    for (const k of [0, T]) for (const [a, b, name, ph] of B.PH) { const xa = X(a + k), xb = X(b + k); c.globalAlpha = alp[ph]; c.fillStyle = col[ph]; c.fillRect(xa, 0, xb - xa, bh); c.globalAlpha = 1; if (c.measureText(name).width < xb - xa - 4) { c.fillStyle = V('--ink'); c.fillText(name, (xa + xb) / 2, bh / 2 + 0.5); } }
    // 頻譜（兩拍）、基線
    c.fillStyle = '#000'; c.fillRect(xl, yi0, xr - xl, yi1 - yi0); c.imageSmoothingEnabled = true; for (const k of [0, T]) c.drawImage(sCan, 0, 0, NC, sCan.height, X(k), yi0, X(T) - X(0), yi1 - yi0);
    const yz = Math.round(Y(0)) + 0.5; c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xl, yz); c.lineTo(xr, yz); c.stroke();
    // 速度刻度（右側）
    const step = [10, 20, 25, 50, 100, 200].find((s) => (top - bot) / s <= 7) || 400, put = []; c.strokeStyle = V('--dim'); c.textAlign = 'left'; c.font = (o.mob ? 10 : 10.5) + 'px ' + FONT;
    for (let v = Math.ceil(bot / step) * step; v <= top + 0.01; v += step) { const y = Math.round(Y(v)) + 0.5; c.beginPath(); c.moveTo(xr, y); c.lineTo(xr + 4, y); c.stroke(); if (y < yi0 + 4 || y > yi1 - 4 || put.some((p) => Math.abs(p - y) < 11)) continue; put.push(y); c.fillStyle = v ? V('--ink') : V('--dim'); c.fillText(v ? (v > 0 ? '+' : '−') + (pw ? Math.abs(v) : (Math.abs(v) / 100).toFixed(1)) : '0', xr + 7, y + 0.5); }
    c.fillStyle = V('--dim'); c.fillText(pw ? 'cm/s' : 'm/s', xr + 7, bh / 2 + 0.5);
    // 心電圖
    const base = ye0 + o.eh * 0.7, amp = o.eh * 0.62; c.strokeStyle = V('--line'); c.beginPath(); c.moveTo(xl, base + 0.5); c.lineTo(xr, base + 0.5); c.stroke();
    c.strokeStyle = V('--ink'); c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i <= 600; i++) { const tt = i / 600 * 2 * T, x = X(tt), y = base - B.ecg(tt % T) * amp; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    // 舒張末期、收縮末期（兩拍）
    c.lineWidth = 1; c.setLineDash([3, 3]); c.font = '10px ' + FONT;
    for (const [tt, s] of [[0, 'ED'], [ES, 'ES'], [T, 'ED'], [T + ES, 'ES'], [2 * T, '']]) { const x = Math.round(X(tt)) + 0.5; c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(x, yi0); c.lineTo(x, yi1); c.stroke(); c.strokeStyle = V('--dim'); c.beginPath(); c.moveTo(x, yi1); c.lineTo(x, yb); c.stroke(); if (s) { c.fillStyle = V('--dim'); c.textAlign = tt ? 'center' : 'left'; c.fillText(s, tt ? x : x - 2, h - 6); } }
    c.setLineDash([]); c.textAlign = 'right'; c.fillStyle = V('--dim'); c.fillText(o.mob ? '示意' : '示意頻譜・示意心電圖', w - 4, h - 6);
    // 模式標示與峰值（第一拍）
    c.font = '600 10px ' + FONT; c.textAlign = 'left'; tx(c, o.mob ? (pw ? 'PW' : 'CW') : pw ? 'PW　取樣深度 ' + (tr.r / 10).toFixed(1) + ' cm' : 'CW　整條游標線', xl + 4, yi0 + 8, GRN);   // 窄畫布只寫模式：長字會蓋到 E 峰標記，取樣深度在圖下讀數有
    const { S, E, A } = shown(), tags = pw ? [[E, 'E'], [A, 'A'], [S, 'Vmax']] : [[S && (!E || Math.abs(S.v) >= Math.abs(E.v)) ? S : E, 'Vmax']];
    for (const [p, s] of tags) { if (!p || !inR(p)) continue; const x = X(p.t), y = Y(p.v); c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); tx(c, s, x + 5, clamp(y + (p.v > 0 ? -6 : 7), yi0 + 18, yi1 - 6), GOLD); }
  }
  D.draw = () => { cv = cv || $('#mm'); if (!cv || !tr || !C) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const dpr = Math.min(2, devicePixelRatio || 1), B = C.B;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const k = [w, h, dpr, document.documentElement.dataset.theme || '', getComputedStyle(document.documentElement).getPropertyValue('--ink')].join(); if (k !== statKey) { drawStatic(w, h, dpr); statKey = k; }
    const c = cv.getContext('2d'), o = lay(w, h), T = B.T, acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#2fd4c4'; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(stat, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = o.ye0 + o.eh * 0.7, amp = o.eh * 0.62; for (const kk of [0, T]) { const x = o.X(B.t + kk); c.strokeStyle = acc; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, o.yb); c.stroke(); c.fillStyle = acc; c.beginPath(); c.arc(x, base - B.ecg(B.t) * amp, 3, 0, 7); c.fill(); } };

  // ---- 讀數 ----
  const fa = (a) => { const v = Math.abs(a); return (a > 0 ? '+' : a < 0 ? '−' : '') + (Math.round(v * 10) % 10 ? v.toFixed(1) : v.toFixed(0)) + '°'; };
  const atPre = () => D.pid && pKey === [poseKey(), D.ang, D.r, D.spec].join('|');
  function report() { const box = $('#dpv'); if (!box || !tr) return; const pw = tr.mode === 'pw', it = (k, v, u) => `<span>${k} <b>${v}</b>${u || ''}</span>`, ob = [], items = [], pre = atPre() ? D.PRE[D.pid] : null;
    const vel = (x) => !inR(x) ? '混疊' : (x.v > 0 ? '＋' : '−') + (pw ? Math.abs(x.v).toFixed(0) : (Math.abs(x.v) / 100).toFixed(2)), u = pw ? ' cm/s' : ' m/s', { S, E, A } = shown(); let top = null;
    if (pw) { if (E) { items.push(it('E', vel(E), inR(E) ? u : '')); if (A) { items.push(it('A', vel(A), inR(A) ? u : '')); if (inR(E) && inR(A)) items.push(it('E/A', (E.v / A.v).toFixed(2))); } }
      if (S) { items.push(it(E ? '收縮期 Vmax' : 'Vmax', vel(S), inR(S) ? u : '')); if (inR(S)) items.push(it('VTI', tr.m.vti.toFixed(1), ' cm')); }
      top = S && (!E || Math.abs(S.v) > Math.abs(E.v)) ? S : E; }
    else { top = S && (!E || Math.abs(S.v) >= Math.abs(E.v)) ? S : E; if (top) { items.push(it('Vmax', vel(top), u + (top === S ? '（收縮期）' : '（舒張期）'))); if (top === S) items.push(it('VTI', tr.m.vti.toFixed(1), ' cm')); } }
    if (top) { const cs = Math.min(1, Math.abs(top.cos)), th = Math.acos(cs) / RAD; items.push(it('θ', th.toFixed(0), '°'), it('cos θ', cs.toFixed(2))); if (!pw) items.push(it('最高速在深度', (top.r / 10).toFixed(1), ' cm'));
      if (th > 20) ob.push(`波束和血流夾 ${th.toFixed(0)}°，量到的只有實際流速的 ${(cs * 100).toFixed(0)}%。移動探頭或換切面，讓游標線和血流更平行。`); }
    if (pw) items.push(it('Nyquist', '±' + tr.nyq.toFixed(0), ' cm/s'));
    if (!top) ob.push(pw ? '取樣容積量不到血流（不在血池裡，或這裡的流速很低）。把取樣點拖到瓣口或流出道，或按上面的預設位置。' : '這條線上量不到血流。把游標線拖過瓣口或流出道，或按上面的預設位置。');
    if (tr.al) ob.push(`混疊：流速超過這個深度的 Nyquist 上限（${tr.nyq.toFixed(0)} cm/s），頻譜折返到基線另一側，峰值量不到。可以移基線，或改用 CW。`);
    box.innerHTML = `<div class="mh"><b>${pw ? 'PW 脈衝波' : 'CW 連續波'}${pre ? '・' + pre.n : ''}</b>　游標線 ${fa(D.ang)}${pw ? '、取樣深度 ' + (D.r / 10).toFixed(1) + ' cm' : ''}　＋朝向探頭、−遠離探頭</div><div class="mv2">${items.join('')}</div>${ob.map((s) => `<div class="ob">${s}</div>`).join('')}<div class="nt">流場與頻譜是示意，不是臨床量測；不列正常值。</div>`;
    const hb = $('#dphowb'); if (hb) hb.innerHTML = (pre ? `<p>${HOW[D.pid]}</p>` : '') + `<p>${HOW[tr.mode]}</p><p>${HOW.ang}</p><p>${HOW.set}</p>`;
    $$('[data-dpp]').forEach((b) => b.classList.toggle('on', !!pre && b.dataset.dpp === D.pid)); }
  function ui() { const set = (id, on) => { const b = document.getElementById(id); if (b) { b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on); } }, hid = (id, hd) => { const el = document.getElementById(id); if (el) el.hidden = hd; }, txt = (id, s) => { const el = document.getElementById(id); if (el) el.textContent = s; };
    set('bdc', D.color); set('bdp', D.spec === 'pw'); set('bdw', D.spec === 'cw'); const any = D.color || !!D.spec;
    hid('dpbar', !any); hid('dpout', !D.spec); if (!mmOn()) hid('mm', !D.spec); hid('dpbase', !D.spec); hid('dpcn', !D.color); hid('dpbox', !D.color);
    txt('dpbase', '基線 ' + ['下移', '置中', '上移'][D.base + 1]); txt('dpcn', '色階 ±' + D.cn); txt('dpbox', '色框 ' + ['小', '中', '大'][D.box]);
    const mn = $('#main'); if (mn) mn.classList.toggle('dpon', any); if (cv) { mmAria = mmAria || cv.getAttribute('aria-label') || ''; cv.setAttribute('aria-label', D.spec ? 'PW／CW 頻譜圖與示意心電圖（兩拍）：點或拖曳跳到該時間' : mmAria); }
    if (!D.spec) $$('[data-dpp]').forEach((b) => b.classList.remove('on')); }

  // ---- 開關、取樣點、預設、重設 ----
  D.dirty = () => { sStale = true; };
  // 每幀呼叫：頻譜開著而且姿勢、游標或基線變了才重算（整個週期約 3 ms）
  D.frame = () => { if (!C || !D.spec || !sStale || !F) return false; const P = getP(); if (!P) return false; sStale = false; const dp = C.S.depth; if (D.r > dp - 4) D.r = dp - 4;
    tr = trace(P, D.ang, D.spec, D.r, dp); setRange(); specImg(); statKey = ''; report(); D.draw(); return true; };
  D.setPt = (ang, r, keep) => { D.ang = clamp(ang, -D.HALF, D.HALF); D.r = clamp(r, 10, C ? C.S.depth - 4 : 150); if (!keep) D.pid = ''; sStale = true; if (C) C.sync(); };
  D.setColor = (on, remember) => { on = !!on && ensure(); D.color = on; if (remember) save(); ui(); if (C) { C.sync(); C.resize(); } };
  D.setSpec = (m, remember) => { m = (m === 'pw' || m === 'cw') && ensure() ? m : ''; const was = !!D.spec, on = !!m, mn = $('#main');
    if (on && mmOn()) MM.set(false, remember);                              // 頻譜和 M-mode 共用同一格，互斥
    D.spec = m; if (remember) save();
    if (on !== was) { mn.classList.toggle('mmon', on); if (typeof UI !== 'undefined' && UI.setMtab && matchMedia('(max-width:860px)').matches) { const mt = mn.dataset.mtab || ''; if (on) { drawer = mt; UI.setMtab(''); } else if (drawer && !mt) UI.setMtab(drawer); } }
    sStale = true; ui(); if (C) { C.sync(); C.resize(); } if (typeof UI !== 'undefined' && UI.sync) UI.sync(); if (C) C.B.draw(); };
  D.toggle = (m) => m === 'c' ? D.setColor(!D.color, true) : D.setSpec(D.spec === m ? '' : m, true);
  D.preset = (id, quiet) => { const p = D.PRE[id]; if (!C || !p || !ensure()) return; D.setSpec(p.m, !quiet); D.setColor(true, !quiet); UI.goView(p.v, { instant: true }); D.box = 1; D.base = 0; D.setPt(p.a, p.r, true); D.pid = id; pKey = [poseKey(), D.ang, D.r, D.spec].join('|'); sStale = true; D.frame(); ui(); report(); };
  D.reset1 = () => { D.pid = ''; D.base = 0; D.ang = 0; D.r = C ? Math.round(C.S.depth * 0.55) : 90; sStale = true; ui(); };   // 第一層重設：游標線與取樣點回中間，開關保留
  D.state = () => ({ color: D.color, spec: D.spec, ang: D.ang, r: D.r, box: D.box, cn: D.cn, base: D.base });
  D.restore = (o) => { if (!o) return; D.setSpec(o.spec, true); D.setColor(o.color, true); D.box = o.box; D.cn = o.cn; D.base = o.base; D.ang = o.ang; D.r = o.r; D.pid = ''; sStale = true; ui(); };
  D.off = () => { D.setSpec('', true); D.setColor(false, true); D.box = 1; D.cn = 60; D.base = 0; D.ang = 0; D.r = C ? Math.round(C.S.depth * 0.55) : 90; D.pid = ''; ui(); };   // 全部重設
  D.info = () => ({ tr, rng, box: C && F ? boxGeo() : null, frames: cFr.filter(Boolean).length });   // 自檢用
  D.init = (ctx) => { C = ctx; cv = $('#mm'); const ub = $('#usbox'), on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
    const ptAt = (ev) => { const r = ub.getBoundingClientRect(), H = C.S.depth * 1.08, k = r.height / H, y0 = 0.03 * H * k, dx = ev.clientX - r.left - r.width / 2, dy = Math.max(1, ev.clientY - r.top - y0); return [Math.atan2(dx, dy) / RAD, Math.hypot(dx, dy) / k]; };
    // 在超音波畫面上拖曳：M-mode 開著時交給 M-mode；否則移動取樣點（游標線角度＋深度），色框跟著取樣點
    ub.addEventListener('pointerdown', (ev) => { if (mmOn() || !(D.color || D.spec) || ev.button > 0 || ev.target.closest('button')) return; drag = true; try { ub.setPointerCapture(ev.pointerId); } catch (er) { /* 合成事件沒有 pointerId */ } D.setPt(...ptAt(ev)); ev.preventDefault(); });
    ub.addEventListener('pointermove', (ev) => { if (drag) D.setPt(...ptAt(ev)); });
    const up = () => { drag = false; }; ub.addEventListener('pointerup', up); ub.addEventListener('pointercancel', up);
    on('bdc', () => D.toggle('c')); on('bdp', () => D.toggle('pw')); on('bdw', () => D.toggle('cw'));
    $$('[data-dpp]').forEach((b) => { b.onclick = () => D.preset(b.dataset.dpp); });
    on('dpbase', () => { D.base = D.base >= 1 ? -1 : D.base + 1; sStale = true; ui(); });
    on('dpcn', () => { D.cn = D.CNS[(D.CNS.indexOf(D.cn) + 1) % D.CNS.length]; ui(); C.sync(); });
    on('dpbox', () => { D.box = (D.box + 1) % D.BOX.length; ui(); C.sync(); });
    if (cv && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (D.spec) D.draw(); }).observe(cv);
    const alt0 = C.B.alt; C.B.alt = () => { if (D.spec) { D.draw(); return true; } return alt0 ? alt0() : false; };
    D.r = Math.round(C.S.depth * 0.55);
    try { let st = null; try { st = JSON.parse(localStorage.getItem('echosim.dop') || 'null'); } catch (er) { /* 無 localStorage */ } if (st && st.s) D.setSpec(st.s); if (st && st.c) D.setColor(true); } catch (er) { console.error('DOP 還原失敗', er); }
    ui(); };
  return D;
})();
if (typeof module !== 'undefined') module.exports = DOP;
