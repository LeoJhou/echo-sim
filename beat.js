'use strict';
// V2.0 心臟跳動：時間表、示意心電圖、變形場、瓣膜開合。FIT 的數字由 tools/beat_fit.js 從標籤體積量出；時間表、心電圖、收縮幅度都是本頁設定示意。
// app.js 在 GL_COMMON 接上 BEAT.GL_DEF＋GL_VALVE（3D 頂點與超音波共用）、GL_HLV（只給超音波）；ui.js 用 BEAT.lab 讓畫面標名跟著動。
const BEAT = (() => {
  const FIT = {"u":[0.82,-0.526,-0.224],"c0":[45.18,-85.28,1233.58],"Lax":74.04,"lv":[null,{"a":-6,"c":[42.07,-80.85,1232.27],"R":2},{"a":-2,"c":[40.09,-91.87,1237.29],"R":11.13},{"a":2,"c":[41.2,-97.28,1237.46],"R":16.23},{"a":6,"c":[44.11,-99.93,1236.79],"R":20.73},{"a":10,"c":[48.05,-101.08,1236.29],"R":23.6},{"a":14,"c":[52,-102.23,1235.75],"R":25.25},{"a":18,"c":[56.23,-102.75,1234.79],"R":25.75},{"a":22,"c":[61.44,-101.53,1233.28],"R":24.62},{"a":26,"c":[66.07,-101.7,1232.64],"R":23.92},{"a":30,"c":[70.16,-102.7,1232.15],"R":23.3},{"a":34,"c":[74.16,-103.76,1231.45],"R":22.28},{"a":38,"c":[77.91,-105.07,1230.45],"R":21.11},{"a":42,"c":[81.35,-106.91,1229.52],"R":19.81},{"a":46,"c":[84.77,-108.77,1228.55],"R":18.68},{"a":50,"c":[88.22,-110.61,1227.71],"R":17.31},{"a":54,"c":[91.59,-112.58,1226.84],"R":16.02},{"a":58,"c":[94.8,-114.62,1225.57],"R":14.64},{"a":62,"c":[97.86,-116.75,1224],"R":13.09},{"a":66,"c":[100.69,-119.09,1222.32],"R":11},{"a":70,"c":[103.53,-121.1,1220.15],"R":8.08},{"a":74,"c":[105.49,-122.81,1217.87],"R":3.25},null],"rv":[null,null,null,null,{"a":6,"c":[28.2,-119.37,1218.81],"R":1.53},{"a":10,"c":[29.82,-120.5,1213.03],"R":7.05},{"a":14,"c":[32.32,-122.75,1210.86],"R":13.03},{"a":18,"c":[35.08,-126.72,1212.81],"R":17.76},{"a":22,"c":[38.8,-130.68,1218.25],"R":22.39},{"a":26,"c":[42.49,-133.48,1220.65],"R":25.99},{"a":30,"c":[45.63,-135.81,1219.99],"R":27.58},{"a":34,"c":[49.12,-137.72,1219.39],"R":28.52},{"a":38,"c":[52.93,-139.26,1219.19],"R":28.89},{"a":42,"c":[56.85,-140.52,1218.72],"R":28.66},{"a":46,"c":[60.81,-141.48,1217.69],"R":27.6},{"a":50,"c":[64.98,-142.16,1216.71],"R":26.45},{"a":54,"c":[69.34,-142.66,1215.98],"R":25.29},{"a":58,"c":[73.88,-142.69,1214.9],"R":23.73},{"a":62,"c":[78.75,-142.3,1214.19],"R":21.21},{"a":66,"c":[84.15,-140.93,1213.15],"R":17.37},{"a":70,"c":[90.34,-137.62,1210.94],"R":12.37},{"a":74,"c":[96.11,-133.9,1208.33],"R":5.56},null],"valves":{"6":{"c":[41.54,-91.09,1232.85],"n":[0.936,-0.328,-0.132],"e1":[0.14,0,0.99],"e2":[-0.324,-0.945,0.046],"ring":[[16.55,0.24,0],[15,-1.55,0],[13.56,-2.18,0],[12.99,-2.02,0],[13.03,-1.4,0],[13.74,-0.05,0],[15.07,1.42,0],[15.81,1.39,0],[15.11,0.15,0],[13.45,-0.61,0],[11.85,-0.47,0],[11.22,-0.32,0],[11.93,-0.35,0],[13.72,0.24,0],[15.78,1.49,0],[16.96,1.82,0]],"Rmax":16.96,"down":2,"up":3,"nOrif":15099,"post":[0.239,0.862,-0.447]},"7":{"c":[29.89,-128.74,1211.71],"n":[0.961,-0.238,-0.139],"e1":[0.143,0,0.99],"e2":[-0.235,-0.971,0.034],"ring":[[16.36,-2.32,0],[16.27,-2.69,0],[16.92,-0.62,0],[17.23,1.78,0],[16.13,1.91,0],[14.88,0.11,0],[14.77,-1.16,0],[15.46,-0.96,0],[15.98,-0.17,0],[16.06,0.55,0],[16.16,0.97,0],[16.2,1.14,0],[16.04,1.41,0],[16.09,1.58,0],[16.42,1.25,0],[16.58,-0.24,0]],"Rmax":17.23,"down":4,"up":5,"nOrif":19731,"post":[0,0,0]},"8":{"c":[51.39,-143.96,1257.37],"n":[-0.07,-0.246,0.967],"e1":[0,0.969,0.246],"e2":[-0.998,0.017,-0.068],"ring":[[13.98,0.62,-75],[16.07,0.25,-75],[16.92,0.38,-75],[16.31,0.18,-75],[15.52,-0.06,-75],[15.06,0.34,-75],[16.78,0.47,-75],[17.46,0.16,-75],[16.58,0.18,-75],[14.6,0.04,-75],[12.75,0.01,-75],[14.57,0.29,-75],[17.16,0.21,-75],[17.58,0.33,-75],[16.22,0.11,-75],[15.1,-0.09,-75]],"Rmax":17.35,"h":[-10.27,3.73],"down":11,"up":4,"nHinge":6799},"14":{"c":[34.06,-123.59,1249.26],"n":[-0.717,-0.447,0.535],"e1":[0,0.768,0.641],"e2":[-0.697,0.459,-0.55],"ring":[[12.04,-0.42,-75],[11.18,-0.52,-75],[10.76,-0.3,-75],[10.91,-0.26,-75],[11.26,0.01,-75],[11.47,0.05,-75],[11.76,0.19,-75],[12.05,0.19,-75],[12.3,0.15,-75],[12.54,0.07,-75],[11.6,-0.1,-75],[10.59,-0.23,-75],[10.12,-0.4,-75],[10.4,-0.5,-75],[11.89,-0.23,-75],[12.78,0.57,-75]],"Rmax":12.5,"h":[-0.87,0.55],"down":10,"up":2,"nHinge":604}}};

  // ---------- 時間表（週期 1000 ms＝60 bpm；t=0＝QRS 起點＝舒張末期；本頁設定示意） ----------
  const T = 1000, FRAME = 20, ES = 380;
  const cs = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [t0, v0] = pts[i - 1], [t1, v1] = pts[i], f = t1 > t0 ? (t - t0) / (t1 - t0) : 1; return v0 + (v1 - v0) * (1 - Math.cos(Math.PI * f)) / 2; } return pts[pts.length - 1][1]; };
  const P_E = [[0, 0], [90, 0], [380, 1], [460, 1], [620, 0.3], [850, 0.25], [960, 0], [1000, 0]];          // 收縮程度：0＝舒張末期，1＝收縮末期
  const P_AV = [[0, 0.3], [40, 0], [460, 0], [520, 1], [620, 0.4], [850, 0.4], [900, 0.85], [1000, 0.3]];    // 二尖瓣、三尖瓣開度
  const P_SL = [[0, 0], [90, 0], [130, 1], [330, 1], [380, 0], [1000, 0]];                                   // 主動脈瓣、肺動脈瓣開度
  const PH = [[0, 40, '舒張末期', 'd'], [40, 90, '等容收縮期', 's'], [90, 380, '射血期', 's'], [380, 460, '等容舒張期', 'r'], [460, 620, '快速充填期', 'r'], [620, 850, '舒張停滯期', 'r'], [850, 1000, '心房收縮期', 'a']];
  const WAVES = [[0.15, 830, 25], [-0.1, 25, 8], [1, 45, 10], [-0.25, 65, 9], [0.3, 310, 40]];             // P Q R S T：振幅、中心 ms、σ
  const e = (t) => cs(P_E, t), oAV = (t) => cs(P_AV, t), oSL = (t) => cs(P_SL, t);
  const phase = (t) => PH.find((p) => t >= p[0] && t < p[1]) || PH[0];
  const ecg = (t) => { let v = 0; for (const [a, c, s] of WAVES) for (const k of [-T, 0, T]) { const d = t - c - k; v += a * Math.exp(-d * d / (2 * s * s)); } return v; };

  // ---------- 變形場：e=1（收縮末期）時每個點的位移，2 mm 格點，RGBA8 編碼 ±20 mm ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const VMAX = 20, ST = 2;
  function prof(arr) { const P = arr.map((x) => x && { c: x.c, R: x.R }); for (let i = 0; i < P.length; i++) if (!P[i]) { let d = 1; while (!P[i - d] && !P[i + d] && d < P.length) d++; const s = P[i - d] || P[i + d]; P[i] = { c: s.c, R: 0, fill: 1 }; }
    return (a) => { const f = Math.max(0, Math.min(P.length - 1.0001, (a + 10) / 4)), i = Math.floor(f), w = f - i, A = P[i], B = P[i + 1]; return { c: [0, 1, 2].map((q) => A.c[q] * (1 - w) + B.c[q] * w), R: A.R * (1 - w) + B.R * w }; }; }
  // 心室徑向收縮：腔內 r→k·r，壁外 r→√(r²−K)（截面面積守恆＝心肌體積不變，內膜收得多、外膜收得少）
  function radial(q, c, R, k, u) { if (R < 0.5) return [0, 0, 0]; const d0 = sub(q, c), h = dot(d0, u), d = [d0[0] - h * u[0], d0[1] - h * u[1], d0[2] - h * u[2]], r = Math.hypot(...d); if (r < 1e-6) return [0, 0, 0];
    const r2 = r < R ? k * r : Math.sqrt(r * r - R * R * (1 - k * k)), f = (r2 - r) / r; return [d[0] * f, d[1] * f, d[2] * f]; }
  function field(q, LV, RV) { const u = FIT.u, a = dot(sub(q, FIT.c0), u), L = FIT.Lax;
    const lon = a < 0 ? 12 * Math.max(0, 1 + a / 45) : a <= L ? 12 * (1 - a / L) : 0;   // 二尖瓣環往心尖下移 12 mm，心尖不動
    const l = LV(a), r = RV(a), F = radial(q, l.c, l.R, 0.6, u);
    if (r.R > 0.5) { const dq = sub(q, r.c), dl = sub(r.c, l.c), s = dot(dq, dl) / (Math.hypot(...dq) * Math.hypot(...dl) + 1e-9), w = Math.max(0, Math.min(1, s * 1.5 + 0.5));
      if (w > 0) { const G = radial(q, r.c, r.R, 0.8, u); for (let i = 0; i < 3; i++) F[i] += G[i] * w; } }
    for (let i = 0; i < 3; i++) F[i] += lon * u[i]; return F; }
  function buildDef(HV, g) {
    const G0 = g.o.map((v) => v - 2), N = g.n.map((n) => Math.ceil((n * g.s + 4) / ST) + 1), [Nx, Ny, Nz] = N, NN = Nx * Ny * Nz;
    const lw = new Float32Array(256); for (const l of [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15]) lw[l] = 1; for (const l of [10, 11, 12, 13]) lw[l] = 0.6;
    const at = (x, y, z) => { const i = Math.floor((x - g.o[0]) / g.s), j = Math.floor((y - g.o[1]) / g.s), k = Math.floor((z - g.o[2]) / g.s); return (i < 0 || j < 0 || k < 0 || i >= g.n[0] || j >= g.n[1] || k >= g.n[2]) ? 0 : HV[i + g.n[0] * (j + g.n[1] * k)]; };
    let W = new Float32Array(NN);
    for (let k = 0; k < Nz; k++) for (let j = 0; j < Ny; j++) for (let i = 0; i < Nx; i++) { const x = G0[0] + ST * i, y = G0[1] + ST * j, z = G0[2] + ST * k; let s = 0;
      for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) s += lw[at(x + a, y + b, z + c)]; W[i + Nx * (j + Ny * k)] = s / 8; }
    // 權重模糊（半徑 2 格、3 次、分軸），心臟外的胸廓不跟著動，但邊界平順不折疊
    const tmp = new Float32Array(NN), str = [1, Nx, Nx * Ny];
    for (let it = 0; it < 3; it++) for (let ax = 0; ax < 3; ax++) { const S = str[ax], n = N[ax];
      for (let id = 0; id < NN; id++) { const c = Math.floor(id / S) % n; let s = 0, m = 0; for (let d = -2; d <= 2; d++) { const cc = c + d; if (cc < 0 || cc >= n) continue; s += W[id + d * S]; m++; } tmp[id] = s / m; }
      W.set(tmp); }
    const LV = prof(FIT.lv), RV = prof(FIT.rv), bytes = new Uint8Array(NN * 4), Fq = new Float32Array(NN * 3);
    for (let k = 0; k < Nz; k++) for (let j = 0; j < Ny; j++) for (let i = 0; i < Nx; i++) { const id = i + Nx * (j + Ny * k), edge = Math.min(i, j, k, Nx - 1 - i, Ny - 1 - j, Nz - 1 - k) * ST, w = W[id] * Math.max(0, Math.min(1, edge / 4));
      const F = w > 1e-4 ? field([G0[0] + ST * i, G0[1] + ST * j, G0[2] + ST * k], LV, RV) : [0, 0, 0];
      for (let q = 0; q < 3; q++) { const b = Math.max(1, Math.min(255, Math.round(128 + F[q] * w / VMAX * 127))); bytes[id * 4 + q] = b; Fq[id * 3 + q] = (b - 128) / 127 * VMAX; } bytes[id * 4 + 3] = 255; }
    return { N, G0, O: G0.map((v) => v - ST / 2), Sz: N.map((n) => n * ST), bytes, Fq };
  }
  // CPU 版：三線性取樣、兩次固定點反變形（和著色器一樣）
  let DEF = null, labFn = null;
  function defAt(x, y, z) { const D = DEF, N = D.N; let fx = (x - D.G0[0]) / ST, fy = (y - D.G0[1]) / ST, fz = (z - D.G0[2]) / ST; if (fx < 0 || fy < 0 || fz < 0 || fx > N[0] - 1 || fy > N[1] - 1 || fz > N[2] - 1) return [0, 0, 0];
    const i = Math.min(N[0] - 2, Math.floor(fx)), j = Math.min(N[1] - 2, Math.floor(fy)), k = Math.min(N[2] - 2, Math.floor(fz)), a = fx - i, b = fy - j, c = fz - k, o = [0, 0, 0];
    for (let dk = 0; dk < 2; dk++) for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) { const w = (di ? a : 1 - a) * (dj ? b : 1 - b) * (dk ? c : 1 - c); if (!w) continue; const id = 3 * (i + di + N[0] * (j + dj + N[1] * (k + dk))); o[0] += w * D.Fq[id]; o[1] += w * D.Fq[id + 1]; o[2] += w * D.Fq[id + 2]; } return o; }
  function undef(x, y, z, E) { if (!DEF || E < 0.001) return [x, y, z]; const d0 = defAt(x, y, z), q = [x - E * d0[0], y - E * d0[1], z - E * d0[2]], d1 = defAt(q[0], q[1], q[2]); return [x - E * d1[0], y - E * d1[1], z - E * d1[2]]; }

  // ---------- 瓣膜（順序 0＝二尖瓣 1＝三尖瓣 2＝主動脈瓣 3＝肺動脈瓣）----------
  const VK = [6, 7, 14, 8], VLAB = { 6: 0, 7: 1, 14: 2, 8: 3 };
  // V2.2：半月瓣閉合時的三條對合線（程序化示意，本頁設定）。其中一條的方向：主動脈瓣朝二尖瓣中心（左、無冠狀瓣葉之間），肺動脈瓣朝主動脈瓣中心；另兩條各隔 120°
  const SL = { H: 0.5, T: 0.5 }, VPS0 = [[14, 6], [8, 14]].map(([a, b]) => { const A = FIT.valves[a], B2 = FIT.valves[b], d = [0, 1, 2].map((i) => B2.c[i] - A.c[i]); return Math.atan2(d[0] * A.e2[0] + d[1] * A.e2[1] + d[2] * A.e2[2], d[0] * A.e1[0] + d[1] * A.e1[1] + d[2] * A.e1[2]); });
  function valveUniforms(V3) { const V = VK.map((k) => FIT.valves[k]), v3 = (key) => ({ value: V.map((x) => new V3(...x[key])) });
    return { uVc: v3('c'), uVn: v3('n'), uVe1: v3('e1'), uVe2: v3('e2'), uVR: { value: V.map((x) => x.Rmax) }, uVa: { value: [0, 0, 0, 0] }, uVlab: { value: VK.slice() }, uVdn: { value: V.map((x) => x.down) }, uVup: { value: V.map((x) => x.up) }, uVps0: { value: [0, 0, VPS0[0], VPS0[1]] },
      uVring: { value: V.flatMap((x) => x.ring.map((r) => new V3(...r))) },
      // 二尖瓣、三尖瓣：程序化示意瓣葉（後葉方向投到瓣口平面、前葉加長比例、閉合時瓣尖在瓣環下游幾 mm；本頁設定）
      uVpost: { value: V.map((x) => { const p = x.post || [0, 0, 0]; return new V3(dot(p, x.e1), dot(p, x.e2), 0); }) }, uVoff: { value: [0.3, 0, 0, 0] }, uVdz: { value: [5, 4, 0, 0] } }; }
  // 3D 瓣膜網格每個頂點屬於哪個瓣：先看頂點的標籤，再看 ±1 mm，最後取最近的瓣中心（以瓣環半徑正規化）
  function valveIds(pos, HV, g, lab) { const n = pos.length / 3, id = new Float32Array(n);
    for (let v = 0; v < n; v++) { const x = pos[3 * v], y = pos[3 * v + 1], z = pos[3 * v + 2]; let r = VLAB[lab(HV, g, x, y, z)];
      if (r === undefined) for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { r = VLAB[lab(HV, g, x + a, y + b, z + c)]; if (r !== undefined) break; }
      if (r === undefined) { let best = 1e9; VK.forEach((k, i) => { const V = FIT.valves[k], d = Math.hypot(x - V.c[0], y - V.c[1], z - V.c[2]) / V.Rmax; if (d < best) { best = d; r = i; } }); }
      id[v] = r; } return id; }

  // ---------- GLSL ----------
  const GL_DEF = `
uniform sampler3D uDef; uniform vec3 uDefO, uDefSz; uniform float uE;
vec3 defAt(vec3 q){ vec3 c=(q-uDefO)/uDefSz; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return vec3(0.); return (texture(uDef,c).rgb*255.-128.)/127.*${VMAX.toFixed(1)}; }
vec3 undef(vec3 p){ if(uE<0.001) return p; vec3 q=p-uE*defAt(p); return p-uE*defAt(q); }`;
  // 瓣葉繞瓣環（hinge）在「徑向—軸向」平面上轉；離 hinge 越遠轉得越少（腱索、心室壁不跟著轉）。sgn=+1 從資料姿勢轉到目前姿勢，−1 反過來
  // 二尖瓣、三尖瓣（k＝0、1）：BodyParts3D 的瓣葉標籤太破碎、看不出開合，改畫程序化示意瓣葉。每個半平面（角度 ps）上瓣葉是一條從瓣環出發的線段：
  // 閉合時指向瓣口中心下游 dz mm（前葉長一點、越過中心 CO mm 互相重疊），打開時轉到和瓣口平面夾 PHO 度。超音波（hlV）與 3D（LEAF_MESH）共用
  const LEAF = { PHO: 100, CO: 3, TH: 0.9, NA: 64, NS: 10 };
  const GL_VALVE = `
uniform vec3 uVc[4], uVn[4], uVe1[4], uVe2[4]; uniform float uVR[4], uVa[4]; uniform vec3 uVring[64];
vec3 vRing(int k, float ps){ float f=(ps+3.14159265)/6.2831853*16.-.5, fl=floor(f), w=f-fl; int i0=int(mod(fl,16.)), i1=int(mod(fl+1.,16.)); return mix(uVring[k*16+i0], uVring[k*16+i1], w); }
vec3 vRot(int k, vec3 q, float sgn, out float yLoc){ vec3 v=q-uVc[k]; float h=dot(v,uVn[k]), x1=dot(v,uVe1[k]), x2=dot(v,uVe2[k]), rho=length(vec2(x1,x2)); float ps=rho>1e-4?atan(x2,x1):0.;
  vec3 rg=vRing(k,ps); float x=rho-rg.x, y=h-rg.y; yLoc=y; float dl=length(vec2(x,y));
  float th=sgn*uVa[k]*radians(rg.z)*(1.-smoothstep(uVR[k],1.6*uVR[k],dl)); float c=cos(th), s=sin(th), xr=x*c-y*s, yr=x*s+y*c;
  vec3 rd=rho>1e-4?(x1*uVe1[k]+x2*uVe2[k])/rho:uVe1[k]; return uVc[k]+(rg.x+xr)*rd+(rg.y+yr)*uVn[k]; }
uniform vec3 uVpost[4]; uniform float uVoff[4], uVdz[4];
// 半平面 ps 上瓣葉的方向 d（徑向、軸向）與長度 Lc
void leafDir(int k, float ps, float op, out vec2 d, out float Lc, out vec3 rg){ rg=vRing(k,ps); float R=rg.x, xc=-R+uVoff[k]*R*dot(uVpost[k].xy,vec2(cos(ps),sin(ps))), yc=uVdz[k];
  Lc=length(vec2(xc,yc))+${LEAF.CO.toFixed(1)}; float phc=atan(yc,-xc), ph=phc+(radians(${LEAF.PHO.toFixed(1)})-phc)*op; d=vec2(-cos(ph),sin(ph)); }
float dLeaf(int k, float ps, float rho, float hh, float op){ vec2 d; float Lc; vec3 rg; leafDir(k,ps,op,d,Lc,rg); vec2 p=vec2(rho-rg.x,hh-rg.y); float t=clamp(dot(p,d),0.,Lc); return length(p-t*d); }
vec3 leafPos(int k, float ps, float s, float op){ vec2 d; float Lc; vec3 rg; leafDir(k,ps,op,d,Lc,rg); vec3 rd=cos(ps)*uVe1[k]+sin(ps)*uVe2[k]; return uVc[k]+(rg.x+s*Lc*d.x)*rd+(rg.y+s*Lc*d.y)*uVn[k]; }`;
  const GL_HLV = `
uniform float uVlab[4], uVdn[4], uVup[4], uVps0[4];
float hlV(vec3 q){ float h=hl(q);
  for(int k=0;k<2;k++){ vec3 v=q-uVc[k]; float hh=dot(v,uVn[k]), x1=dot(v,uVe1[k]), x2=dot(v,uVe2[k]), rho=length(vec2(x1,x2)); if(rho>uVR[k]*1.8+5.) continue;
    if(abs(h-uVlab[k])<.5) h=hh>0.?uVdn[k]:uVup[k]; if(!blood(h)&&h>.5) continue;
    float ps=atan(x2,x1), op=1.-uVa[k]; if(dLeaf(k,ps,rho,hh,op)<${LEAF.TH.toFixed(2)}||dLeaf(k,ps+3.14159265,-rho,hh,op)<${LEAF.TH.toFixed(2)}) return uVlab[k]; }
  for(int k=2;k<4;k++){ vec3 v=q-uVc[k]; float cr=uVR[k]*2.6+2.; if(dot(v,v)>cr*cr) continue;
    if(abs(h-uVdn[k])<.5){ float hc=dot(v,uVn[k]), c1=dot(v,uVe1[k]), c2=dot(v,uVe2[k]), cr2=length(vec2(c1,c2)); if(hc>0.&&hc<uVR[k]*${SL.H.toFixed(2)}&&cr2>uVR[k]*1.15*uVa[k]){ float ca=cr2>1e-4?mod(atan(c2,c1)-uVps0[k]+1.0471976,2.0943951)-1.0471976:0.; if(cr2*abs(sin(ca))<${SL.T.toFixed(2)}) return uVlab[k]; } }
    if(uVa[k]<.001) continue;
    float y; vec3 q2=vRot(k,q,-1.,y); float h2=hl(q2); bool isV2=abs(h2-uVlab[k])<.5, isV=abs(h-uVlab[k])<.5;
    if(isV2&&(isV||blood(h))) return uVlab[k];
    if(isV&&!isV2) return y>0.?uVdn[k]:uVup[k]; }
  return h; }`;

  // ---------- 播放狀態 ----------
  const B = { T, FRAME, ES, FIT, LEAF, PH, e, oAV, oSL, phase, ecg, buildDef, valveIds, valveUniforms, GL_DEF, GL_VALVE, GL_HLV, t: 0, playing: true, speed: 1, dirty: true, last: 0, E: 0 };
  B.init = (HV, g, lab) => { const t0 = Date.now(); DEF = buildDef(HV, g); labFn = lab; B.buildMs = Date.now() - t0; return DEF; };
  B.def = () => DEF;
  B.undef = (x, y, z) => undef(x, y, z, B.E);
  // V2.1：任意時刻的 CPU 取樣（M-mode 用）。undefE＝指定收縮程度的反變形；hlV＝著色器 GL_HLV 的 JS 版（q 是反變形後的座標，oa、os＝房室瓣與半月瓣開度）
  B.undefE = undef; B.defAt = (x, y, z) => DEF ? defAt(x, y, z) : [0, 0, 0];
  const blood = (h) => (h > 1.5 && h < 5.5) || (h > 9.5 && h < 12.5), VV = VK.map((k) => FIT.valves[k]), VPOST = VV.map((x) => { const p = x.post || [0, 0, 0]; return [dot(p, x.e1), dot(p, x.e2)]; }), VOFF = [0.3, 0, 0, 0], VDZ = [5, 4, 0, 0], PHO = LEAF.PHO * Math.PI / 180;
  const vRing = (V, ps) => { const f = (ps + Math.PI) / (2 * Math.PI) * 16 - 0.5, fl = Math.floor(f), w = f - fl, i0 = ((fl % 16) + 16) % 16, a = V.ring[i0], b = V.ring[(i0 + 1) % 16]; return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]; };
  const dLeaf = (k, ps, rho, hh, op) => { const rg = vRing(VV[k], ps), R = rg[0], xc = -R + VOFF[k] * R * (VPOST[k][0] * Math.cos(ps) + VPOST[k][1] * Math.sin(ps)), yc = VDZ[k], Lc = Math.hypot(xc, yc) + LEAF.CO, phc = Math.atan2(yc, -xc), ph = phc + (PHO - phc) * op, dx = -Math.cos(ph), dy = Math.sin(ph), px = rho - rg[0], py = hh - rg[1], t = Math.max(0, Math.min(Lc, px * dx + py * dy)); return Math.hypot(px - t * dx, py - t * dy); };
  B.vRing = vRing;
  // V2.2：半月瓣對合線的 JS 版（著色器 GL_HLV 同一段）。k＝2、3；v＝q−瓣中心；tk＝半厚 mm
  const slY = (k, v, os, tk) => { const V = VV[k], hc = dot(v, V.n); if (hc <= 0 || hc >= V.Rmax * SL.H) return false; const c1 = dot(v, V.e1), c2 = dot(v, V.e2), cr2 = Math.hypot(c1, c2); if (cr2 <= V.Rmax * 1.15 * os) return false; const P3 = 2 * Math.PI / 3, a0 = Math.atan2(c2, c1) - VPS0[k - 2] + P3 / 2, ca = a0 - Math.floor(a0 / P3) * P3 - P3 / 2; return cr2 * Math.abs(Math.sin(ca)) < tk; };
  B.hlV = (vol, g, q, oa, os) => { let h = labFn(vol, g, q[0], q[1], q[2]);
    for (let k = 0; k < 2; k++) { const V = VV[k], vx = q[0] - V.c[0], vy = q[1] - V.c[1], vz = q[2] - V.c[2], x1 = vx * V.e1[0] + vy * V.e1[1] + vz * V.e1[2], x2 = vx * V.e2[0] + vy * V.e2[1] + vz * V.e2[2], rho = Math.hypot(x1, x2); if (rho > V.Rmax * 1.8 + 5) continue;
      const hh = vx * V.n[0] + vy * V.n[1] + vz * V.n[2]; if (h === VK[k]) h = hh > 0 ? V.down : V.up; if (!blood(h) && h > 0.5) continue; if (Math.abs(hh) > V.Rmax * 2 + 12) continue;
      const ps = Math.atan2(x2, x1); if (dLeaf(k, ps, rho, hh, oa) < LEAF.TH || dLeaf(k, ps + Math.PI, -rho, hh, oa) < LEAF.TH) return VK[k]; }
    for (let k = 2; k < 4; k++) { const V = VV[k], v = sub(q, V.c), cr = V.Rmax * 2.6 + 2; if (dot(v, v) > cr * cr) continue;
      if (h === V.down && slY(k, v, os, SL.T)) return VK[k];
      if (os < 0.001) continue;
      const hn = dot(v, V.n), x1 = dot(v, V.e1), x2 = dot(v, V.e2), rho = Math.hypot(x1, x2), ps = rho > 1e-4 ? Math.atan2(x2, x1) : 0, rg = vRing(V, ps), x = rho - rg[0], y = hn - rg[1], dl = Math.hypot(x, y);
      const ss = Math.max(0, Math.min(1, (dl - V.Rmax) / (0.6 * V.Rmax))), th = -os * rg[2] * Math.PI / 180 * (1 - ss * ss * (3 - 2 * ss)), c = Math.cos(th), s = Math.sin(th), xr = x * c - y * s, yr = x * s + y * c;
      const rd = rho > 1e-4 ? [0, 1, 2].map((i) => (x1 * V.e1[i] + x2 * V.e2[i]) / rho) : V.e1, h2 = labFn(vol, g, V.c[0] + (rg[0] + xr) * rd[0] + (rg[1] + yr) * V.n[0], V.c[1] + (rg[0] + xr) * rd[1] + (rg[1] + yr) * V.n[1], V.c[2] + (rg[0] + xr) * rd[2] + (rg[1] + yr) * V.n[2]);
      const isV2 = h2 === VK[k], isV = h === VK[k]; if (isV2 && (isV || blood(h))) return VK[k]; if (isV && !isV2) return y > 0 ? V.down : V.up; }
    return h; };
  B.lab = (vol, g, x, y, z) => { if (B.E < 0.001 || !DEF) return labFn(vol, g, x, y, z); const q = undef(x, y, z, B.E); return labFn(vol, g, q[0], q[1], q[2]); };
  // 畫面標名、切面打勾用：這一點（標籤 h＝主動脈或肺動脈管腔）是不是落在半月瓣的對合線上。回傳 14、8 或 0；以閉合時判斷，厚度放寬到標名的格距抓得到。不改 B.lab，管腔才不會被對合線切成三塊
  B.slCo = (h, x, y, z) => { for (let k = 2; k < 4; k++) if (h === VV[k].down) { const q = (B.E < 0.001 || !DEF) ? [x, y, z] : undef(x, y, z, B.E), v = sub(q, VV[k].c), cr = VV[k].Rmax * 1.5; if (dot(v, v) < cr * cr && slY(k, v, 0, 1.2)) return VK[k]; } return 0; };
  B.setT = (t) => { B.t = ((t % T) + T) % T; B.dirty = true; };
  B.play = (on) => { B.playing = on === undefined ? !B.playing : !!on; B.last = 0; B.dirty = true; };
  B.step = (n) => { B.playing = false; B.setT((Math.round(B.t / FRAME) + n) * FRAME); };
  B.seek = (t) => { B.playing = false; B.setT(t); };
  B.setSpeed = (s) => { B.speed = s; B.dirty = true; B.draw(); };
  // 每格呼叫：回傳 true＝時間變了，要重畫
  B.tick = (ts, active) => { const dt = B.last ? Math.min(100, ts - B.last) : 0; B.last = ts; if (B.playing && active && dt > 0) { B.t = (B.t + dt * B.speed) % T; B.dirty = true; } if (!B.dirty) return false; B.dirty = false; B.E = e(B.t); return true; };
  B.state = () => ({ t: +B.t.toFixed(1), e: +e(B.t).toFixed(3), mvOpen: +oAV(B.t).toFixed(3), avOpen: +oSL(B.t).toFixed(3), phase: phase(B.t)[2], playing: B.playing, speed: B.speed });

  // ---------- 時間軸：示意心電圖＋時相色帶＋游標 ----------
  let cv = null;
  B.ctl = () => { const ph = document.getElementById('bph'); if (ph) ph.textContent = phase(B.t)[2] + '・' + String(Math.round(B.t)).padStart(3, ' ') + ' ms';
    const bp = document.getElementById('bplay'); if (bp) { bp.textContent = B.playing ? '❚❚' : '▶'; bp.setAttribute('aria-label', B.playing ? '暫停（空白鍵）' : '播放（空白鍵）'); bp.classList.toggle('on', B.playing); }
    document.querySelectorAll('[data-spd]').forEach((b) => b.classList.toggle('on', +b.dataset.spd === B.speed));
    const sc = document.getElementById('bspc'); if (sc) sc.textContent = B.speed === 1 ? '1×' : B.speed === 0.5 ? '½×' : '¼×'; };
  // V2.1：M-mode 開著時 B.alt 接手畫合併畫布（mmode.js），心電圖條隱藏
  B.draw = () => { B.ctl(); if (B.alt && B.alt()) return; cv = cv || document.getElementById('ecg'); if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d'), css = getComputedStyle(document.documentElement), V = (k) => css.getPropertyValue(k).trim() || '#888';
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const px = 8, X = (t) => px + t / T * (w - 2 * px), bh = 15, y0 = bh + 4, y1 = h - 13, base = y0 + (y1 - y0) * 0.68, amp = (y1 - y0) * 0.62;
    const col = { s: V('--acc'), r: V('--dim'), a: V('--gold'), d: V('--dim') }, alp = { s: 0.28, r: 0.16, a: 0.3, d: 0.07 };
    c.font = '10.5px system-ui, -apple-system, "PingFang TC", sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
    for (const [a, b, name, k] of PH) { const xa = X(a), xb = X(b); c.globalAlpha = alp[k]; c.fillStyle = col[k]; c.fillRect(xa, 0, xb - xa, bh); c.globalAlpha = 1;
      const tw = c.measureText(name).width; if (tw < xb - xa - 6) { c.fillStyle = V('--ink'); c.fillText(name, (xa + xb) / 2, bh / 2 + 0.5); } }
    c.strokeStyle = V('--line'); c.lineWidth = 1; c.beginPath(); c.moveTo(px, base + 0.5); c.lineTo(w - px, base + 0.5); c.stroke();
    // 舒張末期、收縮末期
    c.setLineDash([3, 3]); c.strokeStyle = V('--dim'); for (const [t, s] of [[0, 'ED 舒張末期'], [ES, 'ES 收縮末期']]) { const x = X(t) + 0.5; c.beginPath(); c.moveTo(x, bh); c.lineTo(x, y1); c.stroke(); c.fillStyle = V('--dim'); c.textAlign = t ? 'center' : 'left'; c.fillText(s, t ? x : x + 1, h - 6); } c.setLineDash([]);
    c.textAlign = 'right'; c.fillStyle = V('--dim'); c.fillText(w < 420 ? '示意 ECG' : '示意心電圖，非真實導程', w - px, h - 6);
    c.strokeStyle = V('--ink'); c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i <= 400; i++) { const t = i / 400 * T, x = X(t), y = base - ecg(t) * amp; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    const xt = X(B.t); c.strokeStyle = V('--acc'); c.lineWidth = 2; c.beginPath(); c.moveTo(xt, 0); c.lineTo(xt, y1); c.stroke(); c.fillStyle = V('--acc'); c.beginPath(); c.arc(xt, base - ecg(B.t) * amp, 3.5, 0, 7); c.fill(); };
  B.bind = () => { cv = document.getElementById('ecg'); if (!cv) return; const tAt = (ev) => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(T - 0.01, (ev.clientX - r.left - 8) / (r.width - 16) * T)); }; let drag = false;
    cv.addEventListener('pointerdown', (ev) => { drag = true; cv.setPointerCapture(ev.pointerId); B.seek(tAt(ev)); });
    cv.addEventListener('pointermove', (ev) => { if (drag) B.seek(tAt(ev)); });
    const up = () => { drag = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
    on('bplay', () => B.play()); on('bprev', () => B.step(-1)); on('bnext', () => B.step(1)); on('bED', () => B.seek(0)); on('bES', () => B.seek(ES));
    document.querySelectorAll('[data-spd]').forEach((b) => b.onclick = () => B.setSpeed(+b.dataset.spd));
    on('bspc', () => B.setSpeed(B.speed === 1 ? 0.5 : B.speed === 0.5 ? 0.25 : 1)); // 手機：三顆速度鈕放不下，改一顆循環
    try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) B.playing = false; } catch (er) { /* 無 matchMedia */ }
    new ResizeObserver(() => B.draw()).observe(cv); };
  return B;
})();
if (typeof module !== 'undefined') module.exports = BEAT;
