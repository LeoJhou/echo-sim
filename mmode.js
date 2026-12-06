'use strict';
// V2.1 M-mode：游標線從扇形頂點出發；沿線把整個心動週期取樣成掃描圖（和超音波畫面同一個變形場、同一套瓣膜開合）；依游標線穿過的構造自動量測。
// 量法照 ASE 2019（Mitchell et al., JASE 2019;32:1-64）。FS、EF（Teichholz）公式、E／A 標示、分層名稱、舒張末期取 QRS 起點都是本頁設定；數值是本模型的幾何量。
const MM = (() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], rad = (d) => d * Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const blood = (h) => (h > 1.5 && h < 5.5) || (h > 9.5 && h < 12.5);
  const M = { on: false, ang: 0, HALF: 44, fast: false, ms: 0, res: null };
  let C = null, G = null, stale = true, key = '', img = null, stat = null, statKey = '', cv = null, dragU = false, uiKey = '', drawer = '';

  // ---------- 幾何 ----------
  const geo = () => { const P = C.pose(), a = rad(M.ang), ca = Math.cos(a), sa = Math.sin(a); return { P, O: [P.O.x, P.O.y, P.O.z], A: [P.A.x, P.A.y, P.A.z], L: [P.L.x, P.L.y, P.L.z], E: [P.E.x, P.E.y, P.E.z], d: [ca * P.A.x + sa * P.L.x, ca * P.A.y + sa * P.L.y, ca * P.A.z + sa * P.L.z] }; };
  const hAt = (g, r, E, oa, os) => BEAT.hlV(C.HV, C.META.heart, BEAT.undefE(g.O[0] + r * g.d[0], g.O[1] + r * g.d[1], g.O[2] + r * g.d[2], E), oa, os);
  const tAt = (g, r) => C.lab(C.TV, C.META.thorax, g.O[0] + r * g.d[0], g.O[1] + r * g.d[1], g.O[2] + r * g.d[2]);
  // 沿游標線的構造分段：心臟標籤 1–15；心臟外是 100＋胸廓標籤（100 軟組織、101 骨、102 軟骨、103 肺）
  M.runs = (t, step = 0.25) => { const g = geo(), E = BEAT.e(t), oa = BEAT.oAV(t), os = BEAT.oSL(t), D = C.S.depth, out = []; let cur = null;
    for (let r = step / 2; r < D; r += step) { const l = hAt(g, r, E, oa, os) || 100 + tAt(g, r); if (cur && cur.l === l) cur.b = r + step / 2; else { cur = { l, a: r - step / 2, b: r + step / 2 }; out.push(cur); } } return out; };
  // 不到 1 mm 的碎段併進前一段（瓣膜、心包、血管壁這些本來就薄的留著），再把相鄰同名的段接起來
  const THIN = (l) => l === 6 || l === 7 || l === 8 || l === 14 || l === 15 || l === 13;
  const clean = (R) => { const o = []; for (const r of R) { const p = o[o.length - 1]; if (p && (p.l === r.l || (r.b - r.a < 1 && !THIN(r.l)))) p.b = r.b; else o.push({ l: r.l, a: r.a, b: r.b }); } return o; };

  // ---------- 量測 ----------
  const CAV = (l) => l === 2 || l === 6 || l === 9;   // 左心室腔內：血、二尖瓣與腱索、乳頭肌（ASE：量到緻密心肌介面，避開腱索與乳頭肌）
  function lvOf(R) { let best = null;
    for (let i = 0; i < R.length; i++) { if (!CAV(R[i].l)) continue; let j = i, bl = 0; while (j < R.length && CAV(R[j].l)) { if (R[j].l === 2) bl += R[j].b - R[j].a; j++; }
      if (bl > 0 && (!best || bl > best.bl)) best = { i, j: j - 1, bl, a: R[i].a, b: R[j - 1].b }; i = j - 1; }
    if (!best || best.bl < 6) return null; const pre = R[best.i - 1]; let pp = R[best.i - 2], k = best.j + 1;
    if (pp && pp.l === 9 && pp.b - pp.a < 3) pp = R[best.i - 3];                 // 中隔右心室面的小樑
    if (R[k] && R[k].l === 3 && R[k].b - R[k].a < 2.5) k++;                      // 二尖瓣環旁一小片左心房
    const post = R[k], aft = R[k + 1];
    return { cav: best, sep: pre && pre.l === 1 && pp && pp.l === 4 ? pre : null, pw: post && post.l === 1 && !(aft && blood(aft.l)) ? post : null }; }
  const AOL = (l) => l === 10 || l === 14;
  function aoOf(R) {
    for (let i = 0; i < R.length; i++) { if (!AOL(R[i].l)) continue; let j = i, bl = 0; while (j < R.length && AOL(R[j].l)) { if (R[j].l === 10) bl += R[j].b - R[j].a; j++; }
      if (bl >= 8) { const lum = { a: R[i].a, b: R[j - 1].b }, wa = R[i - 1] && R[i - 1].l === 13 ? R[i - 1] : null; let k = j, gap = 0; while (k < R.length && R[k].l !== 3 && gap < 14) { gap += R[k].b - R[k].a; k++; }
        if (k < R.length && R[k].l === 3 && R[k].b - R[k].a >= 6) return { a0: wa ? wa.a : lum.a, a1: lum.b, l1: R[k].b, ao: lum.b - (wa ? wa.a : lum.a), la: R[k].b - lum.b };
        return null; } i = j - 1; }
    return null; }
  const obl = (d, ax) => { const s = Math.min(1, Math.abs(dot(d, ax))), th = Math.asin(s); return { deg: th * 180 / Math.PI, over: (1 / Math.cos(th) - 1) * 100 }; };
  const offAx = (g, r) => { const Q = [0, 1, 2].map((i) => g.O[i] + r * g.d[i]), u = BEAT.FIT.u; let b = null;   // 游標線上這一點離左心室長軸多遠（mm）
    for (const p of BEAT.FIT.lv) { if (!p) continue; const v = sub(Q, p.c), ax = dot(v, u); if (!b || Math.abs(ax) < b.ax) b = { ax: Math.abs(ax), perp: Math.hypot(v[0] - ax * u[0], v[1] - ax * u[1], v[2] - ax * u[2]) }; } return b ? b.perp : 0; };
  const teich = (mm) => { const D = mm / 10; return 7 / (2.4 + D) * D * D * D; };
  // 三尖瓣環：游標線上「右心室腔 → 房室交界的組織 → 右心房」那一段（這個模型的心尖四腔掃描面切在三尖瓣環旁 5 mm，瓣環本身不在面上）
  function avj(R) { for (let i = 0; i + 2 < R.length; i++) if (R[i].l === 4 && R[i].b - R[i].a >= 15 && R[i + 1].l === 1 && R[i + 2].l === 5 && R[i + 2].b - R[i + 2].a >= 4) return R[i]; return null; }
  function tapseOf(g, R0, R1) { if (C.S.win !== 'a4c') return null; const r0 = avj(R0), r1 = avj(R1); if (!r0 || !r1) return null;
    const s = r0.b, p0 = [0, 1, 2].map((q) => g.O[q] + g.d[q] * (s + 2)), F = BEAT.defAt(p0[0], p0[1], p0[2]), fd = dot(F, g.d), fl = Math.hypot(...F), val = r0.b - r1.b; if (val < 1) return null;
    return { p0, s0: r0.b, s1: r1.b, val, full: Math.max(fl, val), deg: fl > 0.01 ? Math.acos(Math.min(1, Math.abs(fd) / fl)) * 180 / Math.PI : 0, sAt: (t) => r0.b - BEAT.e(t) / BEAT.e(BEAT.ES) * val }; }
  // 二尖瓣前葉：每一欄左心室腔範圍內最淺的二尖瓣標籤；E＝快速充填期最靠近中隔、A＝心房收縮期最靠近中隔（示意）
  function mvOf(lo, hi) { const { NT, NR, DR, L } = G, T = BEAT.T, dep = new Float32Array(NT).fill(-1); let n = 0;
    for (let j = 0; j < NT; j++) for (let i = Math.max(0, Math.floor(lo / DR)); i < Math.min(NR, Math.ceil(hi / DR)); i++) if (L[j * NR + i] === 6) { dep[j] = (i + 0.5) * DR; n++; break; }
    const pick = (t0, t1) => { let b = null; for (let j = 0; j < NT; j++) { const t = j * T / NT; if (t < t0 || t >= t1 || dep[j] < 0) continue; if (!b || dep[j] < b.r) b = { t, r: dep[j] }; } return b; };
    return { frac: n / NT, E: pick(460, 700), A: pick(850, 1000) }; }
  function analyze() { const g = G.g, R0 = clean(M.runs(0)), R1 = clean(M.runs(BEAT.ES)), o = { level: 'none', R0, R1 };
    const tp = tapseOf(g, R0, R1); if (tp) { o.level = 'tapse'; o.tapse = tp; return o; }
    const a0 = aoOf(R0); if (a0) { const a1 = aoOf(R1); o.level = 'ao'; o.ao = { d: a0, s: a1, Ao: a0.ao, LA: a1 ? a1.la : null }; o.obl = obl(g.d, BEAT.FIT.valves[14].n); return o; }
    const l0 = lvOf(R0), l1 = lvOf(R1); o.lv0 = l0; o.lv1 = l1;
    if (l0 && l0.sep && l0.pw) { o.mv = mvOf(l0.sep.b - 2, l0.pw.a); const len = (r) => r ? r.b - r.a : null;
      if (o.mv.frac > 0.25) o.level = 'mv';
      else if (l1 && l1.sep && l1.pw && len(l0.sep) >= 5 && len(l0.pw) >= 5) { o.level = 'lv'; o.obl = obl(g.d, BEAT.FIT.u); o.off = offAx(g, (l0.cav.a + l0.cav.b) / 2); const d = len(l0.cav), s = l1 ? len(l1.cav) : null, vd = teich(d), vs = s != null ? teich(s) : null;
        o.lv = { IVSd: len(l0.sep), LVIDd: d, LVPWd: len(l0.pw), IVSs: l1 ? len(l1.sep) : null, LVIDs: s, LVPWs: l1 ? len(l1.pw) : null, FS: s != null ? (d - s) / d * 100 : null, EF: vs != null ? (vd - vs) / vd * 100 : null }; } }
    return o; }

  // ---------- 掃描圖 ----------
  const hs = (x, y, z) => { let n = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) | 0; n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  const TINT = { 2: [0.95, 0.6, 0.12], 3: [0.9, 0.45, 0.8], 4: [0.15, 0.75, 0.7], 5: [0.55, 0.85, 0.3], 6: [0.95, 0.9, 0.3], 7: [0.95, 0.9, 0.3], 8: [0.95, 0.9, 0.3], 9: [0.7, 0.45, 0.25], 10: [0.95, 0.2, 0.2], 11: [0.25, 0.45, 0.95], 12: [0.45, 0.55, 0.8], 14: [0.95, 0.9, 0.3], 15: [0.85, 0.85, 0.6] };
  function build() { const t0 = performance.now(), g = geo(), S = C.S, D = S.depth, DR = M.fast ? 1 : 0.5, NT = M.fast ? 50 : 100, NR = Math.ceil(D / DR), T = BEAT.T, HV = C.HV, gh = C.META.heart;
    const L = new Uint8Array(NT * NR), px = new Uint8ClampedArray(NT * NR * 4), tl = new Uint8Array(NR), Tr = new Float32Array(NR), sp = new Float32Array(NR), hh = new Uint8Array(NR);
    const eo = (h, t) => h < 0.5 ? (t === 3 ? (S.lsh ? 0.55 : 0.24) : t === 2 ? 0.10 : t === 1 ? 0.95 : t === 4 ? 0.33 : t === 5 ? 0.012 : t === 6 ? 0.8 : 0.24) : h === 1 ? 0.42 : h <= 5 ? 0.012 : h <= 8 ? 0.9 : h === 9 ? 0.5 : h <= 12 ? 0.012 : h === 13 ? 0.8 : h === 14 ? 0.9 : h === 15 ? 1.15 : 0.012;
    for (let i = 0; i < NR; i++) tl[i] = tAt(g, (i + 0.5) * DR);
    const sh = []; if (S.bsh || S.lsh) for (let rr = 1.2; rr < D; rr += 2.4) sh.push([rr, tAt(g, rr)]);   // 聲影：和超音波畫面一樣每 2.4 mm 一步
    for (let i = 0; i < NR; i++) { const r = (i + 0.5) * DR; let t = 1; for (const [rr, l] of sh) { if (rr >= r - 1.2) break; if (l === 3) { if (S.lsh) t *= 0.35; } else if (l === 2) t *= 0.95; else if (l === 1) { if (S.bsh) t *= 0.22; } if (t < 0.01) break; } Tr[i] = t; }
    for (let j = 0; j < NT; j++) { const t = j * T / NT, E = BEAT.e(t), oa = BEAT.oAV(t), os = BEAT.oSL(t);
      for (let i = 0; i < NR; i++) { const r = (i + 0.5) * DR, q = BEAT.undefE(g.O[0] + r * g.d[0], g.O[1] + r * g.d[1], g.O[2] + r * g.d[2], E), h = BEAT.hlV(HV, gh, q, oa, os); hh[i] = h; L[j * NR + i] = h || 100 + tl[i];
        sp[i] = hs(Math.floor(q[0] * 2.2), Math.floor(q[1] * 2.2), Math.floor(q[2] * 2.2)) * hs(Math.floor(q[2] * 3.3) + 11, Math.floor(q[0] * 3.3) + 5, Math.floor(q[1] * 3.3) + 3) * 4; }
      for (let i = 0; i < NR; i++) { const r = (i + 0.5) * DR, h = hh[i], id = (i * NT + j) * 4; let e = eo(h, h ? 0 : tl[i]); if (i > 0 && i < NR - 1 && blood(hh[i - 1]) !== blood(hh[i + 1])) e += 0.3;
        let I = r < 1.5 ? 0 : e * (0.22 + 0.78 * sp[i]) * Tr[i] * (1.05 - 0.33 * r / D); I = Math.pow(clamp(I * S.gain, 0, 1), 0.75);
        const tn = S.tint && TINT[h]; px[id] = 255 * (I + (tn ? tn[0] * 0.55 : 0)); px[id + 1] = 255 * (I + (tn ? tn[1] * 0.55 : 0)); px[id + 2] = 255 * (I + (tn ? tn[2] * 0.55 : 0)); px[id + 3] = 255; } }
    if (!img) img = document.createElement('canvas'); img.width = NT; img.height = NR; img.getContext('2d').putImageData(new ImageData(px, NT, NR), 0, 0);
    G = { NT, NR, DR, L, g, D }; M.res = analyze(); M.ms = performance.now() - t0; statKey = ''; }

  // ---------- 合併畫布：時相色帶＋M-mode 掃描圖＋示意心電圖（兩拍，共用時間軸） ----------
  const NAME = { 2: '左心室', 3: '左心房', 4: '右心室', 5: '右心房', 6: '二尖瓣', 7: '三尖瓣', 8: '肺動脈瓣', 9: '乳頭肌', 10: '主動脈', 11: '肺動脈', 12: '靜脈', 14: '主動脈瓣', 15: '心包', 16: '冠狀竇', 101: '肋骨', 102: '肋軟骨', 103: '肺', 104: '肝' };
  function layers() { const R = M.res.R0, plax = C.S.win === 'plax', out = []; let first = true;
    R.forEach((r, i) => { const len = r.b - r.a; let n = NAME[r.l]; const p = R[i - 1], q = R[i + 1], pl = p ? p.l : 100, ql = q ? q.l : 100;
      if (r.l === 100) { if (first && len >= 4) n = '胸壁'; first = false; } else first = false;
      if (r.l === 1) n = (pl === 4 && CAV(ql)) || (CAV(pl) && ql === 4) ? '心室中隔' : CAV(pl) && !blood(ql) ? (plax ? '左心室後壁' : '左心室壁') : pl >= 100 && ql === 4 ? (plax ? '右心室前壁' : '右心室壁') : CAV(ql) && pl >= 100 ? '左心室壁' : (pl === 3 && ql === 5) || (pl === 5 && ql === 3) ? '心房中隔' : null;
      if (!n || len < (r.l === 6 || r.l === 7 || r.l === 14 || r.l === 8 || r.l === 15 ? 0.7 : 3)) return; out.push({ n, mid: (r.a + r.b) / 2, len }); });
    return out; }
  const lay = (w, h) => { const mob = w < 360, xl = 22, xr = w - (mob ? 60 : 72), bh = 13, eh = mob ? 24 : 30, yb = h - 13, ye0 = yb - eh, yi0 = bh + 2, yi1 = ye0 - 3; return { mob, xl, xr, bh, eh, yb, ye0, yi0, yi1, X: (tt) => xl + tt / (2 * BEAT.T) * (xr - xl) }; };
  const FONT = 'system-ui, -apple-system, "PingFang TC", sans-serif';
  function drawStatic(w, h, dpr) { if (!stat) stat = document.createElement('canvas'); stat.width = Math.round(w * dpr); stat.height = Math.round(h * dpr);
    const c = stat.getContext('2d'), css = getComputedStyle(document.documentElement), V = (k) => css.getPropertyValue(k).trim() || '#888', T = BEAT.T, ES = BEAT.ES, o = lay(w, h), { xl, xr, bh, yb, ye0, yi0, yi1, X } = o, D = G.D, Y = (r) => yi0 + r / D * (yi1 - yi0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.textBaseline = 'middle';
    const col = { s: V('--acc'), r: V('--dim'), a: V('--gold'), d: V('--dim') }, alp = { s: 0.28, r: 0.16, a: 0.3, d: 0.07 }; c.font = '10px ' + FONT; c.textAlign = 'center';
    for (const k of [0, T]) for (const [a, b, name, ph] of BEAT.PH) { const xa = X(a + k), xb = X(b + k); c.globalAlpha = alp[ph]; c.fillStyle = col[ph]; c.fillRect(xa, 0, xb - xa, bh); c.globalAlpha = 1; if (c.measureText(name).width < xb - xa - 4) { c.fillStyle = V('--ink'); c.fillText(name, (xa + xb) / 2, bh / 2 + 0.5); } }
    // 掃描圖
    c.fillStyle = '#000'; c.fillRect(xl, yi0, xr - xl, yi1 - yi0); c.imageSmoothingEnabled = true; const hI = (yi1 - yi0) * (G.NR * G.DR / D);
    c.save(); c.beginPath(); c.rect(xl, yi0, xr - xl, yi1 - yi0); c.clip(); for (const k of [0, T]) c.drawImage(img, 0, 0, G.NT, G.NR, X(k), yi0, X(T) - X(0), hI); c.restore();
    // 深度刻度（cm）
    c.strokeStyle = V('--dim'); c.fillStyle = V('--dim'); c.lineWidth = 1; c.textAlign = 'right'; const big = D <= 120 ? 2 : 5;
    for (let cm = 0; cm * 10 <= D; cm++) { const y = Math.round(Y(cm * 10)) + 0.5, b = cm % big === 0; c.beginPath(); c.moveTo(xl - (b ? 6 : 3), y); c.lineTo(xl, y); c.stroke(); if (b && cm) c.fillText(cm, xl - 8, y); }
    // 心電圖
    const base = ye0 + o.eh * 0.7, amp = o.eh * 0.62; c.strokeStyle = V('--line'); c.beginPath(); c.moveTo(xl, base + 0.5); c.lineTo(xr, base + 0.5); c.stroke();
    c.strokeStyle = V('--ink'); c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i <= 600; i++) { const tt = i / 600 * 2 * T, x = X(tt), y = base - BEAT.ecg(tt % T) * amp; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    // 舒張末期、收縮末期（兩拍）
    c.lineWidth = 1; c.setLineDash([3, 3]); c.font = '10px ' + FONT;
    for (const [tt, s] of [[0, 'ED'], [ES, 'ES'], [T, 'ED'], [T + ES, 'ES'], [2 * T, '']]) { const x = Math.round(X(tt)) + 0.5; c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(x, yi0); c.lineTo(x, yi1); c.stroke(); c.strokeStyle = V('--dim'); c.beginPath(); c.moveTo(x, yi1); c.lineTo(x, yb); c.stroke(); if (s) { c.fillStyle = V('--dim'); c.textAlign = tt ? 'center' : 'left'; c.fillText(s, tt ? x : x - 2, h - 6); } }
    c.setLineDash([]); c.textAlign = 'right'; c.fillStyle = V('--dim'); c.fillText(o.mob ? '示意' : '合成影像・示意心電圖', w - 4, h - 6);
    // 分層標示（舒張末期那一格沿游標線的構造）
    const Ls = layers().sort((a, b) => b.len - a.len), put = []; c.font = (o.mob ? 10 : 10.5) + 'px ' + FONT; c.textAlign = 'left';
    for (const l of Ls) { const y = clamp(Y(l.mid), yi0 + 5, yi1 - 5); if (put.some((p) => Math.abs(p - y) < 11)) continue; put.push(y); c.strokeStyle = V('--dim'); c.beginPath(); c.moveTo(xr, Math.round(Y(l.mid)) + 0.5); c.lineTo(xr + 4, Math.round(y) + 0.5); c.stroke(); c.fillStyle = V('--ink'); c.fillText(l.n, xr + 6, y + 0.5); }
    // 量測卡尺
    const R = M.res, gold = '#f0c040', teal = '#2fd4c4', f1 = (v) => v.toFixed(1);
    const tag = (s, x, y, colr, al) => { c.font = '600 10px ' + FONT; c.textAlign = al || 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(s, x, y); c.fillStyle = colr; c.fillText(s, x, y); };
    const cal = (tt, a, b, colr, s, lf) => { const x = Math.round(X(tt)) + 0.5, ya = Y(a), yb2 = Y(b); c.strokeStyle = colr; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, ya); c.lineTo(x, yb2); c.moveTo(x - 3.5, ya); c.lineTo(x + 3.5, ya); c.moveTo(x - 3.5, yb2); c.lineTo(x + 3.5, yb2); c.stroke(); if (s) tag(s, lf ? x - 6 : x + 6, clamp((ya + yb2) / 2, yi0 + 6, yi1 - 6), colr, lf ? 'right' : 'left'); };
    if (R.level === 'lv') { const a = R.lv0, b = R.lv1, m = R.lv; cal(T, a.sep.a, a.sep.b, gold, 'IVSd ' + f1(m.IVSd), true); cal(T, a.cav.a, a.cav.b, gold, 'LVIDd ' + f1(m.LVIDd), true); cal(T, a.pw.a, a.pw.b, gold, 'LVPWd ' + f1(m.LVPWd), true);
      if (b) { if (b.sep) cal(T + ES, b.sep.a, b.sep.b, teal, 'IVSs ' + f1(m.IVSs)); cal(T + ES, b.cav.a, b.cav.b, teal, 'LVIDs ' + f1(m.LVIDs)); if (b.pw) cal(T + ES, b.pw.a, b.pw.b, teal, 'LVPWs ' + f1(m.LVPWs)); } }
    if (R.level === 'ao') { const a = R.ao; cal(T, a.d.a0, a.d.a1, gold, 'Ao ' + f1(a.Ao), true); if (a.s) cal(T + ES, a.s.a1, a.s.l1, teal, 'LA ' + f1(a.LA)); }
    if (R.level === 'mv') for (const k of [0, T]) for (const [p, s] of [[R.mv.E, 'E'], [R.mv.A, 'A']]) if (p) tag(s, X(p.t + k), Math.max(yi0 + 6, Y(p.r) - 7), gold, 'center');
    if (R.level === 'tapse') { const t = R.tapse, x0 = X(T), x1 = X(T + ES); c.strokeStyle = gold; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(x0, Y(t.s0) + 0.5); c.lineTo(x1 + 4, Y(t.s0) + 0.5); c.stroke(); c.setLineDash([]); cal(T + ES, Math.min(t.s0, t.s1), Math.max(t.s0, t.s1), gold, 'TAPSE ' + f1(t.val)); } }
  M.draw = () => { cv = cv || $('#mm'); if (!cv || !G) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const k = [w, h, dpr, document.documentElement.dataset.theme || '', getComputedStyle(document.documentElement).getPropertyValue('--ink')].join(); if (k !== statKey) { drawStatic(w, h, dpr); statKey = k; }
    const c = cv.getContext('2d'), o = lay(w, h), T = BEAT.T, acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#2fd4c4'; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(stat, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = o.ye0 + o.eh * 0.7, amp = o.eh * 0.62; for (const kk of [0, T]) { const x = o.X(BEAT.t + kk); c.strokeStyle = acc; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, o.yb); c.stroke(); c.fillStyle = acc; c.beginPath(); c.arc(x, base - BEAT.ecg(BEAT.t) * amp, 3, 0, 7); c.fill(); } };

  // ---------- 讀數 ----------
  const HOW = {
    lv: '舒張末期在二尖瓣瓣尖正下方、垂直左心室長軸量：心室中隔厚度（右心室腔–中隔介面到中隔–左心室腔介面）、左心室內徑、後壁厚度（後壁–腔介面到後壁–心包介面）同一層一起量，避開腱索與乳頭肌；收縮末期內徑量腔最小的那一格。ASE 2019 不建議例行用 M-mode 線性量測做定量，左心室容積與 EF 建議用 3D，沒有 3D 時用 2D 雙平面圓盤法。<span class="set">本頁設定</span>：舒張末期取 QRS 起點；FS＝(LVIDd−LVIDs)/LVIDd；EF 用 Teichholz 公式 V＝7D³/(2.4＋D)。',
    ao: '游標線垂直主動脈根部與左心房，放在主動脈竇層。主動脈：舒張末期，leading edge 到 leading edge。左心房前後徑：收縮末期，從主動脈竇後壁的 leading edge 量到左心房後壁的 leading edge（ASE 2019 以 2D 為優先，M-mode 也可以）。<span class="set">本頁設定</span>：用模型的構造邊界近似 leading edge。',
    mv: 'ASE 2019 建議在胸骨旁長軸錄二尖瓣與左心室的 M-mode，因為它的時間解析度高、看得到時間事件。這一層不列線性量測。<span class="set">本頁設定</span>：E、A 標在前葉於快速充填期與心房收縮期最靠近中隔的位置，是示意。',
    tapse: '心尖四腔，游標線沿右心室游離壁、對準外側三尖瓣環，盡量和瓣環的運動方向平行；量瓣環從舒張末期到收縮末期往心尖移動的距離（ASE 2019）。<span class="set">本頁設定</span>：量游標線上右心室腔和房室交界的邊界，從舒張末期到收縮末期移動的距離；這個模型的心尖四腔掃描面在三尖瓣環旁約 5 mm，量到的是房室交界，不是瓣環本身。',
    none: '把游標線移到主動脈根部與左心房、二尖瓣、左心室（胸骨旁長軸），或右心室游離壁底部的房室交界（心尖四腔），才會出現量測。'
  };
  const HEAD = { lv: '左心室層', ao: '主動脈根部・左心房層', mv: '二尖瓣層', tapse: 'TAPSE', none: '沒有可量測的組合' };
  const fa = (a) => { const v = Math.abs(a); return (a > 0 ? '+' : a < 0 ? '−' : '') + (Math.round(v * 10) % 10 ? v.toFixed(1) : v.toFixed(0)) + '°'; };
  function report() { const R = M.res, box = $('#mmv'); if (!box || !R) return; const f1 = (v) => v == null ? '—' : v.toFixed(1), f0 = (v) => v == null ? '—' : v.toFixed(0), it = (k, v, u) => '<span>' + k + ' <b>' + v + '</b>' + (u || '') + '</span>'; let s = '', ob = '';
    if (R.level === 'lv') { const m = R.lv; s = it('IVSd', f1(m.IVSd)) + it('LVIDd', f1(m.LVIDd)) + it('LVPWd', f1(m.LVPWd)) + it('IVSs', f1(m.IVSs)) + it('LVIDs', f1(m.LVIDs)) + it('LVPWs', f1(m.LVPWs)) + '<span class="u">mm</span>' + it('FS', f0(m.FS), '%') + it('EF', f0(m.EF), '%（Teichholz）'); }
    if (R.level === 'ao') s = it('主動脈（舒張末期）', f1(R.ao.Ao), ' mm') + it('左心房前後徑（收縮末期）', f1(R.ao.LA), ' mm') + it('LA／Ao', R.ao.LA == null ? '—' : (R.ao.LA / R.ao.Ao).toFixed(2));
    if (R.level === 'mv') s = '<span>前葉在舒張期打開兩次：E（快速充填）、A（心房收縮）。這一層看時間事件，不列線性量測。</span>';
    if (R.level === 'tapse') { const t = R.tapse; s = it('TAPSE', f1(t.val), ' mm'); ob = t.deg >= 3 && (1 - t.val / t.full) >= 0.005 ? '游標線和房室交界的運動方向夾 ' + f0(t.deg) + '°：量到的約偏小 ' + f0((1 - t.val / t.full) * 100) + '%（沿運動方向是 ' + f1(t.full) + ' mm）' : '游標線大致平行房室交界的運動方向'; }
    if (R.level === 'none') s = '<span>' + HOW.none + '</span>';
    if (R.obl && R.level !== 'mv') ob = R.obl.deg >= 3 ? '游標線偏離垂直 ' + f0(R.obl.deg) + '°：線性量測約偏大 ' + (R.obl.over < 10 ? R.obl.over.toFixed(1) : f0(R.obl.over)) + '%。要量準得移動探頭，讓游標線垂直' + (R.level === 'ao' ? '主動脈長軸' : '左心室長軸') : '游標線大致垂直' + (R.level === 'ao' ? '主動脈長軸' : '左心室長軸');
    const ob2 = R.level === 'lv' && R.off >= 7 ? '游標線沒有通過左心室腔的中心（離長軸 ' + f0(R.off) + ' mm）：量到的是弦，內徑會偏小' : '';
    const warn = (R.obl && R.obl.deg >= 10 && R.level !== 'mv') || (R.tapse && R.tapse.deg >= 20);
    box.innerHTML = '<div class="mh"><b>' + HEAD[R.level] + '</b>　游標線 ' + fa(M.ang) + '</div><div class="mv2">' + s + '</div>' + (ob ? '<div class="' + (warn ? 'ob' : 'nt') + '">' + ob + '</div>' : '') + (ob2 ? '<div class="ob">' + ob2 + '</div>' : '') + (R.level === 'none' ? '' : '<div class="nt">本模型的幾何量，不是臨床量測。</div>');
    const hb = $('#mmhowb'); if (hb) hb.innerHTML = HOW[R.level]; const hw = $('#mmhow'); if (hw) hw.hidden = R.level === 'none';
    $$('[data-mmp]').forEach((b) => b.classList.toggle('on', b.dataset.mmp === R.level)); }

  // ---------- 狀態 ----------
  const ui = () => { const k = M.on + '|' + M.ang; if (k === uiKey) return; uiKey = k; const s = $('#mang'), o = $('#omang'); if (s) s.value = M.ang; if (o) o.textContent = fa(M.ang);
    const b = $('#bmm'); if (b) { b.classList.toggle('on', M.on); b.setAttribute('aria-pressed', M.on ? 'true' : 'false'); } };
  M.dirty = () => { stale = true; ui(); };
  M.frame = () => { if (!C || !M.on || !stale) return false; cv = cv || $('#mm'); const P = C.pose(); if (!P) return false; const S = C.S;
    const k = [P.O.x, P.O.y, P.O.z, P.A.x, P.A.y, P.A.z, P.L.x, P.L.y, P.L.z, M.ang, S.depth, S.gain, S.bsh, S.lsh, S.tint, S.win, M.fast].map((v) => typeof v === 'number' ? v.toFixed(3) : v).join();
    stale = false; if (k === key && G) return false; key = k; build(); report(); M.draw(); return true; };
  M.setAng = (a) => { a = clamp(Math.round(a * 2) / 2, -M.HALF, M.HALF); if (a === M.ang) return; M.ang = a; M.dirty(); if (C) C.sync(); };
  M.set = (on, remember) => { on = !!on; if (on && typeof DOP !== 'undefined' && DOP.spec) DOP.setSpec('', remember);   // V2.5：M-mode 和 PW／CW 頻譜共用同一格，互斥
    if (remember) { try { localStorage.setItem('echosim.mm', on ? '1' : '0'); } catch (er) { /* 無 localStorage */ } }
    if (on === M.on) { ui(); return; } M.on = on; $('#main').classList.toggle('mmon', on); if (typeof UI !== 'undefined' && UI.setMtab && matchMedia('(max-width:860px)').matches) { const mt = $('#main').dataset.mtab || ''; if (on) { drawer = mt; UI.setMtab(''); } else if (drawer && !mt) UI.setMtab(drawer); } for (const id of ['mmbar', 'mm', 'mmout']) { const el = document.getElementById(id); if (el) el.hidden = !on; }
    M.dirty(); if (C) { C.sync(); C.resize(); } if (typeof UI !== 'undefined' && UI.sync) UI.sync(); BEAT.draw(); };
  M.toggle = () => M.set(!M.on, true);
  // 預設位置：先到標準切面，再把游標線對準目標點（投影到掃描面）
  const lvc = (a) => { const P = BEAT.FIT.lv.filter(Boolean); let b = P[0]; for (const p of P) if (Math.abs(p.a - a) < Math.abs(b.a - a)) b = p; return b.c; };
  M.target = (id) => { const g = geo(), V = BEAT.FIT.valves[14]; let Q = null;
    if (id === 'ao') Q = [0, 1, 2].map((q) => V.c[q] + V.n[q] * M.TG.ao); else if (id === 'mv') Q = lvc(M.TG.mv); else if (id === 'lv') Q = lvc(M.TG.lv); 
    if (id === 'tapse') { const keep = M.ang; let a = null, bb = 1e9;   // 最外側、看得到房室交界、波束不被肋骨擋住的角度，再往內 1°
      for (let x = -M.HALF; x <= M.HALF; x += 1) { M.ang = x; const R = clean(M.runs(0, 0.5)), r0 = avj(R); if (!r0 || !avj(clean(M.runs(BEAT.ES, 0.5)))) continue;
        const bone = R.reduce((q, r) => q + (r.l === 101 && r.b <= r0.a ? r.b - r.a : 0), 0); if (bone < bb - 0.5) { bb = bone; a = x; } if (bone < 0.3) { a = x + 1; break; } }
      M.ang = keep; return a; }
    if (!Q) return null; const v = sub(Q, g.O); return clamp(Math.atan2(dot(v, g.L), dot(v, g.A)) * 180 / Math.PI, -M.HALF, M.HALF); };
  M.TG = { ao: 6, mv: 17, lv: 36 };   // 主動脈瓣中心往主動脈側 mm；左心室長軸上離二尖瓣環的 mm（本頁設定）
  M.preset = (id, quiet) => { if (!C) return; if (!M.on) M.set(true, !quiet); UI.goView(id === 'tapse' ? 'a4c' : 'plax', { instant: true }); const a = M.target(id); if (a != null) M.setAng(a); M.frame(); };
  // 超音波畫面上的游標線
  M.overlay = (c, w, h, k, y0) => { const a = rad(M.ang), D = C.S.depth, x0 = w / 2, sx = Math.sin(a) * k, sy = Math.cos(a) * k; c.save(); c.strokeStyle = '#f0c040'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + D * sx, y0 + D * sy); c.stroke(); c.setLineDash([]);
    const hr = D * 0.9; c.fillStyle = '#f0c040'; c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(x0 + hr * sx, y0 + hr * sy, 6, 0, 7); c.fill(); c.stroke();
    const R = M.res; if (R && G && !stale) { c.strokeStyle = '#f0c040'; c.lineWidth = 1.5; const nx = Math.cos(a), ny = -Math.sin(a), tk = (r) => { const x = x0 + r * sx, y = y0 + r * sy; c.beginPath(); c.moveTo(x - 5 * nx, y - 5 * ny); c.lineTo(x + 5 * nx, y + 5 * ny); c.stroke(); };
      if (R.level === 'tapse') tk(R.tapse.sAt(BEAT.t)); }
    c.restore(); };
  M.state = () => { const R = M.res || {}; return { on: M.on, ang: M.ang, level: R.level, lv: R.lv, ao: R.ao && { Ao: R.ao.Ao, LA: R.ao.LA }, tapse: R.tapse && { val: R.tapse.val, full: R.tapse.full, deg: R.tapse.deg }, obl: R.obl, off: R.off, mv: R.mv, ms: +M.ms.toFixed(1) }; };
  M.init = (ctx) => { C = ctx; cv = $('#mm'); const ub = $('#usbox');
    const angAt = (ev) => { const r = ub.getBoundingClientRect(), H = C.S.depth * 1.08, k = r.height / H, y0 = 0.03 * H * k; return Math.atan2(ev.clientX - r.left - r.width / 2, Math.max(1, ev.clientY - r.top - y0)) * 180 / Math.PI; };
    ub.addEventListener('pointerdown', (ev) => { if (!M.on || ev.button > 0 || ev.target.closest('button')) return; dragU = true; M.fast = true; try { ub.setPointerCapture(ev.pointerId); } catch (er) { /* 合成事件沒有 pointerId */ } M.setAng(angAt(ev)); ev.preventDefault(); });
    ub.addEventListener('pointermove', (ev) => { if (dragU) M.setAng(angAt(ev)); });
    const up = () => { if (!dragU) return; dragU = false; M.fast = false; M.dirty(); }; ub.addEventListener('pointerup', up); ub.addEventListener('pointercancel', up);
    const sl = $('#mang'); if (sl) { sl.addEventListener('input', () => { M.fast = true; M.setAng(+sl.value); }); sl.addEventListener('change', () => { M.fast = false; M.dirty(); }); }
    $$('[data-mmp]').forEach((b) => { b.onclick = () => M.preset(b.dataset.mmp); });
    const bm = $('#bmm'); if (bm) bm.onclick = () => M.toggle();
    if (cv) { const tAt2 = (ev) => { const r = cv.getBoundingClientRect(), o = lay(r.width, r.height), tt = clamp((ev.clientX - r.left - o.xl) / (o.xr - o.xl), 0, 0.9999) * 2 * BEAT.T; return tt % BEAT.T; }; let drag = false;
      cv.addEventListener('pointerdown', (ev) => { drag = true; try { cv.setPointerCapture(ev.pointerId); } catch (er) { /* 同上 */ } BEAT.seek(tAt2(ev)); });
      cv.addEventListener('pointermove', (ev) => { if (drag) BEAT.seek(tAt2(ev)); }); const end = () => { drag = false; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      new ResizeObserver(() => { if (M.on) M.draw(); }).observe(cv); }
    BEAT.alt = () => { if (!M.on || !G) return M.on; M.draw(); return true; };
    let st = null; try { st = localStorage.getItem('echosim.mm'); } catch (er) { /* 無 localStorage */ } if (st === '1') M.set(true); ui(); };
  return M;
})();
