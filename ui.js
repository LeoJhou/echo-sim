'use strict';
// 心臟超音波探頭模擬器 V1.0：介面（主題、分頁、收合、對話框、功能目錄、重設、畫面標名、基礎概念、鍵盤）。
// 比 app.js 先載入；app.js 的全域（S、vis、META、HV、TV_、WIN、lab、rad、pose、icsName）在呼叫時才用。
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const LS = {
  get(k, d) { try { const v = localStorage.getItem('echosim.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('echosim.' + k, JSON.stringify(v)); } catch (e) { /* 存不了就算了 */ } },
  setRaw(k, v) { try { if (v == null) localStorage.removeItem('echosim.' + k); else localStorage.setItem('echosim.' + k, v); } catch (e) { /* 同上 */ } }
};
const UI = { names: LS.get('names', 1) ? 1 : 0, stored: { vis: LS.get('vis', null), mode: LS.get('mode', null) }, ctx: null, labs: [], drawn: [], flashKey: null, flashUntil: 0 };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isMobile = () => matchMedia('(max-width:860px)').matches;

// ---------- 深淺色：跟系統，手動切換只在和系統不同時才記 ----------
const mqDark = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
const themeNow = () => root.dataset.theme || (mqDark.matches ? 'dark' : 'light');
function themeUI() { const dark = themeNow() === 'dark', b = $('#btheme'), s = dark ? '切到淺色' : '切到深色'; b.textContent = dark ? '☀' : '☾'; b.title = s; b.setAttribute('aria-label', s); if (UI.ctx) UI.ctx.stageColor(); }
function toggleTheme() { const t = themeNow() === 'dark' ? 'light' : 'dark', sys = mqDark.matches ? 'dark' : 'light'; if (t === sys) { delete root.dataset.theme; LS.setRaw('theme', null); } else { root.dataset.theme = t; LS.setRaw('theme', t); } themeUI(); }
mqDark.addEventListener('change', themeUI);
addEventListener('storage', (e) => { if (e.key !== 'echosim.theme') return; if (e.newValue === 'light' || e.newValue === 'dark') root.dataset.theme = e.newValue; else delete root.dataset.theme; themeUI(); });
$('#btheme').onclick = toggleTheme;

// ---------- 分頁、收合、手機抽屜 ----------
function setTab(t, keep) {
  const tab = t === 'basics' ? 'basics' : 'sim', sim = tab === 'sim'; $('#app').dataset.tab = tab; $('#main').hidden = !sim; $('#basics').hidden = sim;
  $$('#tabs button').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  if (keep) LS.set('tab', tab);
  if (!sim) renderBasics(); else if (UI.ctx) { UI.ctx.resize(); UI.ctx.dirtyU(); UI.ctx.dirty3(); }
}
$$('#tabs button').forEach((b) => b.onclick = () => setTab(b.dataset.tab, true));
function setFold(side, v, keep) {
  $('#main').classList.toggle(side === 'left' ? 'fl' : 'fr', !!v); const b = $('.pfold[data-fold=' + side + ']'); b.setAttribute('aria-expanded', !v);
  if (keep) { const f = LS.get('folds', {}); f[side] = v ? 1 : 0; LS.set('folds', f); }
  if (UI.ctx) requestAnimationFrame(() => UI.ctx.resize());
}
const folded = (side) => $('#main').classList.contains(side === 'left' ? 'fl' : 'fr');
$$('.pfold').forEach((b) => b.onclick = () => setFold(b.dataset.fold, 1, true));
$$('.pstrip').forEach((b) => b.onclick = () => setFold(b.dataset.unfold, 0, true));
function setMtab(t, keep) { $('#main').dataset.mtab = t || ''; $$('#mtabs button').forEach((b) => { const on = b.dataset.mtab === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); if (keep) LS.set('mtab', t || ''); }
$$('#mtabs button').forEach((b) => b.onclick = () => setMtab($('#main').dataset.mtab === b.dataset.mtab ? '' : b.dataset.mtab, true));

// ---------- 對話框、提示 ----------
const closeDlgs = () => $$('dialog[open]').forEach((d) => d.close());
function openDlg(id) { const d = $('#' + id); if (!d.open) { closeDlgs(); d.showModal(); } return d; }
$$('dialog').forEach((d) => {
  $$('[data-close]', d).forEach((b) => b.onclick = () => d.close());
  if (!('closedBy' in HTMLDialogElement.prototype)) d.addEventListener('click', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }); // Safari：點背景關閉
});
let toastT = 0;
const hideToast = () => { clearTimeout(toastT); $('#toast').hidden = true; };
function toast(msg, o = {}) {
  const t = $('#toast'), s = document.createElement('span'); t.textContent = ''; s.textContent = msg; t.append(s);
  if (o.action) { const b = document.createElement('button'); b.textContent = o.action; b.onclick = () => { hideToast(); o.fn(); }; t.append(b); }
  t.hidden = false; const arm = () => { clearTimeout(toastT); toastT = setTimeout(hideToast, o.ms || 4000); }; arm(); t.onmouseenter = () => clearTimeout(toastT); t.onmouseleave = arm;
}
function flash(el) { if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1500); }
// 帶我去：只切到模擬器、展開欄位、捲到控制項並閃兩下；不替使用者按下去，也不記成使用者的選擇
function reveal(sel, o = {}) {
  closeDlgs(); if (!o.stay) setTab('sim');
  let el = $(sel); if (!el) return; if (el.matches('input[type=checkbox]')) el = el.closest('label') || el;
  if (isMobile()) { if (o.mtab) setMtab(o.mtab); } else if (o.pane && folded(o.pane)) setFold(o.pane, 0);
  setTimeout(() => { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); flash(el); }, 30);   // 不用 rAF：分頁在背景時 rAF 會被節流
}
$('#bfeat').onclick = () => openFeat(); $('#bhelp').onclick = () => openDlg('dhelp'); $('#binfo').onclick = () => openDlg('dinfo'); $('#hfeatbtn').onclick = () => openFeat();

// ---------- 3D 上方三顆、名稱開關、兩層重設 ----------
$$('#stbar button').forEach((b) => b.onclick = () => { const k = b.dataset.sv; if (k === 'face') { UI.ctx.faceFan(); if (vis.bone || vis.cart) toast('扇形被肋骨擋住時，按旁邊的「骨架」拿掉骨架'); return; } if (k === 'bones') vis.bone = vis.cart = (vis.bone || vis.cart) ? 0 : 1; else vis[k] = vis[k] ? 0 : 1; LS.set('vis', vis); UI.ctx.apply(); });
UI.setNames = (v) => { UI.names = v ? 1 : 0; LS.set('names', UI.names); UI.sync(); if (UI.ctx) UI.ctx.dirtyU(); };
$('#bnames').onclick = () => UI.setNames(!UI.names);
const MODES_T = { slide: ['進退・轉探頭', '探頭在食道裡推進、後退，或整支向左、向右轉。'], rot: ['晶片角度', '探頭不動，晶片從 0° 轉到 180°，切面繞著波束中線轉。'], tilt: ['前屈・後屈', '尖端往前彎或往後彎，波束跟著偏向頭側或腳側。'], rock: ['側屈', '尖端往左或往右彎。'] };   // V2.6 經食道的四組動作（沿用同一組按鈕與滑桿）
const TEE_TXT = [['[data-mode=slide]', '進退・轉探頭'], ['[data-mode=rot]', '晶片角度'], ['[data-mode=tilt]', '前屈・後屈'], ['[data-mode=rock]', '側屈'], ['#ctl .s1', '轉探頭：＋＝向左轉（逆時針）'], ['#ctl .s2', '進退：＋＝推進、−＝後退'], ['#srot', '0°＝橫切，畫面右＝病人左；90°＝縱切，畫面右＝頭側'], ['#srock', '＋＝尖端往畫面右那一側彎'], ['#home', '探頭回食道中段起點']];
let modeWin = null;
const MODES = { slide: ['Slide', '探頭在皮膚上移到新的位置。'], rot: ['Rotate', '位置不動，把 marker 轉到新的方向。'], tilt: ['Tilt', '位置不動，擺動探頭面，看同一條軸上的其他切面。'], rock: ['Rock', '留在同一個切面內，朝 marker 或遠離 marker 擺動，把構造置中或延伸視野。'] };
let labStale = true, labLast = 0, labT = 0, vT = 0;
UI.sync = () => {
  $$('#stbar button').forEach((b) => { const k = b.dataset.sv; if (k === 'face') return; const on = k === 'bones' ? !!(vis.bone || vis.cart) : !!vis[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const bn = $('#bnames'); bn.classList.toggle('on', !!UI.names); bn.setAttribute('aria-pressed', !!UI.names);
  const tee = !!(WIN[S.win] && WIN[S.win].tee), M = tee ? MODES_T : MODES;
  if (modeWin !== tee) { modeWin = tee; for (const [q, t] of TEE_TXT) { const el = $(q); if (!el) continue; if (el.dataset.t0 == null) el.dataset.t0 = el.textContent; el.textContent = tee ? t : el.dataset.t0; } $('#sx').setAttribute('aria-label', tee ? '轉探頭（度）' : 'Slide 往病人左右'); $('#sz').setAttribute('aria-label', tee ? '進退（mm）' : 'Slide 往頭腳'); $('#rot').setAttribute('aria-label', tee ? '晶片角度' : 'Rotate'); $('#tilt').setAttribute('aria-label', tee ? '前屈後屈' : 'Tilt'); $('#rock').setAttribute('aria-label', tee ? '側屈' : 'Rock'); }
  $('#hudm').textContent = M[S.mode][0]; $('#mdesc').textContent = M[S.mode][1]; labStale = true;
  clearTimeout(vT); vT = setTimeout(() => { if (UI.renderViews) UI.renderViews(); }, 120);   // 標準切面小卡：停 120 ms 才重算該看到的構造
};
let undoSnap = null;
const saveAll = () => { LS.set('names', UI.names); LS.set('vis', vis); LS.set('mode', S.mode); };
UI.resetAll = () => { const c = UI.ctx; undoSnap = Object.assign(c.snap(), { names: UI.names }); UI.names = 1; c.defaults(); saveAll(); try { $('#poprst').hidePopover(); } catch (e) { /* 沒開著 */ } toast('已全部重設', { action: '復原', fn: UI.undo, ms: 8000 }); };
UI.undo = () => { if (!undoSnap) return; UI.names = undoSnap.names; UI.ctx.restore(undoSnap); saveAll(); undoSnap = null; toast('已復原'); };
$('#brst').onclick = () => UI.ctx.resetView(); $('#ball').onclick = () => UI.resetAll();
if ('popover' in HTMLElement.prototype) $('#poprst').addEventListener('beforetoggle', (e) => { if (e.newState !== 'open') return; const r = $('#brm').getBoundingClientRect(), p = $('#poprst'); p.style.top = (r.bottom + 6) + 'px'; p.style.right = Math.max(8, innerWidth - r.right) + 'px'; p.style.left = 'auto'; });
else { $('#brm').hidden = true; $('#rst').classList.add('solo'); }

// ---------- 超音波畫面上的構造名稱 ----------
const SN = { LV: ['左心室', 'LV'], LA: ['左心房', 'LA'], RV: ['右心室', 'RV'], RA: ['右心房', 'RA'], MV: ['二尖瓣', 'MV'], TV: ['三尖瓣', 'TV'], PV: ['肺動脈瓣', 'PV'], AV: ['主動脈瓣', 'AV', '（示意）'], Ao: ['主動脈', 'Ao'], DAo: ['降主動脈', ''], PA: ['肺動脈', 'PA'], pap: ['乳頭肌', ''], IVS: ['心室中隔', 'IVS'], IAS: ['心房中隔', 'IAS'], peri: ['心包', '', '（示意）'], CS: ['冠狀竇', 'CS', '（示意）'], liver: ['肝', ''], IVC: ['下腔靜脈', 'IVC'], SVC: ['上腔靜脈', 'SVC'], AAo: ['升主動脈', ''], arch: ['主動脈弓', ''], BCA: ['頭臂動脈', ''], LCCA: ['左頸總動脈', ''], LSA: ['左鎖骨下動脈', ''] };
const sname = (k, short) => SN[k][0] + (short || !SN[k][1] ? '' : ' ' + SN[k][1]) + (SN[k][2] || '');
const isIVC = (x, y, z) => z < 1131 ? x < 0 : y < -104 + (z - 1131) * 0.5;   /* V2.4：胸廓體積裡的血管腔只有兩條（下腔靜脈下段、降主動脈下段，z 1050–1165）；這條分界是 node 逐格驗過的（兩條都 0 誤判，最小間距 0.5 mm），app.js 著色器上色用同一條；重建後血管位置變了要重找 */
// 在掃描平面上取格（深度 16 cm 以內 136×96；更深就加格數，格距不超過 1.7 mm，薄的瓣膜才不會漏），回傳每個看得到的構造的標名位置（x＝畫面橫向 mm、marker 側為正；d＝深度 mm）
function computeLabels(P, D, bsh, lsh) {
  const ND = Math.max(96, Math.ceil(D / 1.7)), NX = 2 * Math.round(ND * 0.7083), c = D / ND, n = NX * ND, cls = new Uint8Array(n), NA = 128, occ = new Float32Array(NA).fill(1e9), O = P.O, A = P.A, L = P.L, gh = META.heart, gt = META.thorax;
  const LM = META.land, IJ = LM.IVCj || [0, 0, -1e9], LAy = LM.LA[1] + 10;   // V2.4：內部類別 18 冠狀竇、19 肝、20 下腔靜脈、21 心臟體積外比左心房更後面的血管（降主動脈）、22 其他心臟體積外的血管（16＝心室中隔、17＝心房中隔已用掉）
  const co = { 8: [], 14: [] };
  for (let a = 0; a < NA; a++) { // 每條波束被骨、肺擋掉的深度
    const th = rad(-45 + 90 * (a + 0.5) / NA), sx = Math.sin(th), cx = Math.cos(th); let T = 1;
    for (let r = 1.2; r < D; r += 2.4) { const x = O.x + (A.x * cx + L.x * sx) * r, y = O.y + (A.y * cx + L.y * sx) * r, z = O.z + (A.z * cx + L.z * sx) * r, t = lab(TV_, gt, x, y, z); if (!t || lab(HV, gh, x, y, z)) continue; if (t === 3) { if (lsh) T *= 0.35; } else if (t === 2) T *= 0.95; else if (t === 1 && bsh) T *= 0.22; if (T < 0.15) { occ[a] = r; break; } }
  }
  for (let j = 0; j < ND; j++) { const d = (j + 0.5) * c; for (let i = 0; i < NX; i++) { const x = (i + 0.5 - NX / 2) * c; if (Math.abs(x) > d) continue; const r = Math.hypot(x, d); if (r > D) continue; const a = Math.min(NA - 1, Math.max(0, Math.floor((Math.atan2(x, d) / (Math.PI / 2) + 0.5) * NA))); if (r > occ[a]) continue; const px = O.x + A.x * d + L.x * x, py = O.y + A.y * d + L.y * x, pz = O.z + A.z * d + L.z * x, h0 = BEAT.lab(HV, gh, px, py, pz); let h = h0; if (h0 === 16) h = 18; else if (h0 === 12) { if (pz < IJ[2] + 12 && Math.hypot(px - IJ[0], py - IJ[1], pz - IJ[2]) < 28) h = 20; else if (P.Tt && pz > 1252 && Math.hypot(px + 8, py + 138) < 15) h = 23; }   /* V2.6：類別 23＝上腔靜脈（靜脈類別裡 z>1252、離 (−8,−138) 15 mm 內的那一柱；只在經食道標） */ else if (!h0) { const t = lab(TV_, gt, px, py, pz); if (t === 4) h = 19; else if (t === 5) h = isIVC(px, py, pz) ? 20 : 21; } cls[j * NX + i] = h; if (h === 10 || h === 11) { const s = BEAT.slCo(h, px, py, pz); if (s) co[s].push(j * NX + i); } } }   // V2.2：半月瓣的對合線另外收（co），標名、打勾算成瓣膜
  const dt = (src) => { // 兩趟 chamfer 距離（單位：格）
    const g = new Float32Array(n), q = 1.4142; for (let i = 0; i < n; i++) g[i] = src(i) ? 0 : 1e6;
    for (let j = 0; j < ND; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; let v = g[k]; if (i > 0 && g[k - 1] + 1 < v) v = g[k - 1] + 1; if (j > 0) { if (g[k - NX] + 1 < v) v = g[k - NX] + 1; if (i > 0 && g[k - NX - 1] + q < v) v = g[k - NX - 1] + q; if (i < NX - 1 && g[k - NX + 1] + q < v) v = g[k - NX + 1] + q; } g[k] = v; }
    for (let j = ND - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) { const k = j * NX + i; let v = g[k]; if (i < NX - 1 && g[k + 1] + 1 < v) v = g[k + 1] + 1; if (j < ND - 1) { if (g[k + NX] + 1 < v) v = g[k + NX] + 1; if (i < NX - 1 && g[k + NX + 1] + q < v) v = g[k + NX + 1] + q; if (i > 0 && g[k + NX - 1] + q < v) v = g[k + NX - 1] + q; } g[k] = v; }
    return g;
  };
  const dLV = dt((i) => cls[i] === 2), dRV = dt((i) => cls[i] === 4), dLA = dt((i) => cls[i] === 3), dRA = dt((i) => cls[i] === 5);
  for (let i = 0; i < n; i++) if (cls[i] === 1) { const a = dLV[i] * c, b = dRV[i] * c; if (a <= 9 && b <= 9 && a + b <= 16) cls[i] = 16; else { const p = dLA[i] * c, q = dRA[i] * c; if (p <= 6 && q <= 6 && p + q <= 10) cls[i] = 17; } } // 夾在兩個心室／兩個心房之間的心肌＝中隔
  const edge = dt((k) => { const i = k % NX, j = (k / NX) | 0, v = cls[k]; return i === 0 || j === 0 || i === NX - 1 || j === ND - 1 || cls[k - 1] !== v || cls[k + 1] !== v || cls[k - NX] !== v || cls[k + NX] !== v; });
  const WANT = [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], seen = new Uint8Array(n), comps = {};
  for (let s = 0; s < n; s++) { const k = cls[s]; if (seen[s] || !WANT[k]) continue; const st = [s], cells = []; seen[s] = 1;
    while (st.length) { const p = st.pop(), pi = p % NX, pj = (p / NX) | 0; cells.push(p); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const qi = pi + di, qj = pj + dj; if (qi < 0 || qj < 0 || qi >= NX || qj >= ND) continue; const q = qj * NX + qi; if (!seen[q] && cls[q] === k) { seen[q] = 1; st.push(q); } } }
    (comps[k] = comps[k] || []).push(cells); }
  for (const k in comps) comps[k].sort((a, b) => b.length - a.length);
  const out = [], X = (p) => ((p % NX) + 0.5 - NX / 2) * c, Dp = (p) => (((p / NX) | 0) + 0.5) * c;
  const cen = (cells) => { let sx = 0, sd = 0; for (const p of cells) { sx += X(p); sd += Dp(p); } return [sx / cells.length, sd / cells.length]; };
  const area = (key, cells, min, g = edge) => { if (!cells || cells.length * c * c < min) return; let b = cells[0]; for (const p of cells) if (g[p] > g[b]) b = p; out.push({ key, x: X(b), d: Dp(b), kind: 'area', r: (edge[b] + 0.5) * c }); }; // 取最裡面的一點
  const thin = (key, cells, min) => { if (!cells || cells.length < min) return; const [mx, md] = cen(cells); let b = cells[0], bd = 1e9; for (const p of cells) { const e = (X(p) - mx) ** 2 + (Dp(p) - md) ** 2; if (e < bd) { bd = e; b = p; } } out.push({ key, x: X(b), d: Dp(b), kind: 'thin', r: 0 }); }; // 取離重心最近的一格
  const top = (k) => comps[k] && comps[k][0], all = (k) => comps[k] && [].concat(...comps[k]); // 瓣膜很薄，在這個格距上常斷成幾塊，整類一起算
  const VLV = [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1], inC = (k) => dt((p) => { const i = p % NX, j = (p / NX) | 0, v = cls[p]; return i === 0 || j === 0 || i === NX - 1 || j === ND - 1 || !(v === k || VLV[v]); }); // 心腔標名：瓣葉算腔內，否則心跳時瓣葉圍成的環中心會被當成心腔最深處
  const open = (k) => { const keep = (comps[k] || []).filter((cells) => { let nv = 0, no = 0; for (const p of cells) { const pi = p % NX; for (const q of [pi > 0 ? p - 1 : -1, pi < NX - 1 ? p + 1 : -1, p - NX, p + NX]) { if (q < 0 || q >= n || cls[q] === k) continue; if (VLV[cls[q]]) nv++; else no++; } } return nv <= no; }), kc = [].concat(...keep); return kc.length * c * c >= 150 ? kc : all(k); }; // 被瓣葉圍住的那塊（張開的瓣口）不放心腔標名
  const dV = dt((p) => VLV[cls[p]]), inV = (k) => { const g = inC(k); for (let i = 0; i < n; i++) g[i] = Math.min(g[i], dV[i]); return g; }; // 也要離瓣葉遠：張開的瓣口環常不封閉，上面的 open 認不出來
  area('LV', open(2), 150, inV(2)); area('LA', open(3), 150, inV(3)); area('RV', open(4), 150, inV(4)); area('RA', open(5), 150, inV(5)); area('PA', top(11), 60); area('IVS', top(16), 60); area('liver', top(19), 300); area('IVC', top(20), 60); area('SVC', top(23), 40);
  let gotAo = 0, gotD = 0, archC = null;
  // V2.4：主動脈弓與三條分支用地標投影（地標離掃描面 8 mm 內、附近 8 mm 內有主動脈的格）；只有主動脈弓地標命中才啟用，原有切面的 Ao／DAo 規則不變
  const E = P.E || { x: A.y * L.z - A.z * L.y, y: A.z * L.x - A.x * L.z, z: A.x * L.y - A.y * L.x }, R8 = Math.ceil(8 / c);
  const proj = (lm) => { if (!lm) return -1; const vx = lm[0] - O.x, vy = lm[1] - O.y, vz = lm[2] - O.z, e = vx * E.x + vy * E.y + vz * E.z, d = vx * A.x + vy * A.y + vz * A.z, x = vx * L.x + vy * L.y + vz * L.z; if (Math.abs(e) > 8 || d <= 0 || Math.hypot(x, d) > D) return -1; const i0 = Math.floor(x / c + NX / 2), j0 = Math.floor(d / c); let b = -1; for (let dj = -R8; dj <= R8; dj++) for (let di = -R8; di <= R8; di++) { const qi = i0 + di, qj = j0 + dj; if (qi < 0 || qj < 0 || qi >= NX || qj >= ND || di * di + dj * dj > R8 * R8) continue; const q = qj * NX + qi, v = cls[q]; if ((v === 10 || v === 21 || v === 22) && (b < 0 || edge[q] > edge[b])) b = q; } return b; };
  const pa = proj(LM.arch);
  if (pa >= 0) { archC = (comps[10] || []).find((cells) => cells.includes(pa)) || null; gotAo = 1; out.push({ key: 'arch', x: X(pa), d: Dp(pa), kind: 'area', r: (edge[pa] + 0.5) * c });
    for (const [key, lm] of [['AAo', LM.ascTop], ['BCA', LM.BCA], ['LCCA', LM.LCCA], ['LSA', LM.LSCA], ['DAo', LM.descTop]]) { let b = proj(lm); if (key !== 'AAo' && key !== 'DAo') for (const t of [0.2, 0.35, 0.5]) { if (b >= 0) break; b = proj(lm.map((v, i) => v + (LM.arch[i] - v) * t)); } if (b < 0 || b === pa) continue;   // 分支頂端地標在探頭旁邊、扇形外：沿「地標→主動脈弓」往下找
      out.push({ key, x: X(b), d: Dp(b), kind: key === 'AAo' || key === 'DAo' ? 'area' : 'thin', r: (edge[b] + 0.5) * c }); if (key === 'DAo') gotD = 1; } }
  for (const cells of (comps[10] || []).filter((x) => x !== archC).slice(0, 2)) { const [mx, md] = cen(cells), desc = O.y + A.y * md + L.y * mx > META.land.LA[1] + 10; if (desc && !gotD) { area('DAo', cells, 60); gotD = 1; } else if (!desc && !gotAo) { area('Ao', cells, 60); gotAo = 1; } } // 比左心房更後面的那塊叫降主動脈
  if (!gotD) area('DAo', top(21), 60);   // 心臟體積外的降主動脈（胸廓體積的血管腔）
  thin('CS', all(18), 6);
  thin('MV', all(6), 6); thin('TV', all(7), 6); thin('PV', (all(8) || []).concat(co[8]), 6); thin('AV', (all(14) || []).concat(co[14]), 3); thin('pap', top(9), 15); thin('IAS', top(17), 5);
  let pn = 0, pb = -1; for (let p = 0; p < n; p++) if (cls[p] === 15) { pn++; if (Math.abs(X(p)) <= Dp(p) * 0.577 && (pb < 0 || Dp(p) > Dp(pb))) pb = p; } // 心包：中央 ±30° 內最深的一格
  if (pn >= 10 && pb >= 0) out.push({ key: 'peri', x: X(pb), d: Dp(pb), kind: 'thin', r: 0 });
  return out;
}
UI.computeLabels = computeLabels;
// 被肋骨擋住的比例：128 條波束裡，只算骨頭衰減就在畫面深度內變黑（同 computeLabels 的門檻）的比例；心臟裡的不算
UI.ribBlock = (P, D) => {
  const NA = 128, O = P.O, A = P.A, L = P.L, gh = META.heart, gt = META.thorax; let nb = 0;
  for (let a = 0; a < NA; a++) { const th = rad(-45 + 90 * (a + 0.5) / NA), sx = Math.sin(th), cx = Math.cos(th); let T = 1;
    for (let r = 1.2; r < D; r += 2.4) { const x = O.x + (A.x * cx + L.x * sx) * r, y = O.y + (A.y * cx + L.y * sx) * r, z = O.z + (A.z * cx + L.z * sx) * r, t = lab(TV_, gt, x, y, z); if (t !== 1 || lab(HV, gh, x, y, z)) continue; T *= 0.22; if (T < 0.15) { nb++; break; } } }
  return nb / NA;
};
// 解剖查詢（打勾、找構造）一律以舒張末期判斷：心臟跳動時瓣膜開合、心壁位移，不該讓打勾跟著閃
const atED = (f) => { const e0 = BEAT.E; BEAT.E = 0; try { return f(); } finally { BEAT.E = e0; } };
function labelsAtStart(w, set) { const sv = Object.assign({}, S), d0 = (WIN[S.win] && WIN[S.win].depth) || 160, d1 = (WIN[w] && WIN[w].depth) || 160; Object.assign(S, { win: w, sx: 0, sz: 0, rot: 0, tilt: 0, rock: 0 }, d0 !== d1 ? { depth: d1 } : null, set); try { return atED(() => computeLabels(pose(), S.depth, S.bsh, S.lsh)).map((l) => l.key); } finally { Object.assign(S, sv); } }
UI.drawLabels = (c, w, h, k, y0) => {
  const now = performance.now();
  if (labStale) { if (now - labLast >= 50) { UI.labs = computeLabels(UI.ctx.pose(), S.depth, S.bsh, S.lsh); labLast = now; labStale = false; } else if (!labT) labT = setTimeout(() => { labT = 0; UI.ctx.dirtyU(); }, 55); }
  const short = w < 440, fs = w < 560 ? 11 : 12, th = fs + 4, boxes = [{ x0: w / 2 + 8, y0: y0 - 8, x1: w / 2 + 92, y1: y0 + 12 }], drawn = [];
  c.save(); c.font = '600 ' + fs + 'px system-ui, -apple-system, "PingFang TC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const items = UI.labs.map((l) => ({ l, ax: w / 2 + l.x * k, ay: y0 + l.d * k, text: sname(l.key, short) })).sort((a, b) => (a.l.kind === b.l.kind ? b.l.r - a.l.r : a.l.kind === 'area' ? -1 : 1));
  let mx = 0, my = 0; for (const it of items) { mx += it.ax; my += it.ay; } mx /= items.length || 1; my /= items.length || 1; // 所有錨點的中心：拉引線的標名優先往外放，中間才不會擠成一團
  for (const it of items) {
    const tw = c.measureText(it.text).width + 8, hw = tw / 2, ring = [];
    let ux = it.ax - mx, uy = it.ay - my; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    for (const R of [18, 30, 44, 60, 80, 100]) for (let a = 0; a < 12; a++) { const ca = Math.cos(a * Math.PI / 6), sa = Math.sin(a * Math.PI / 6); ring.push([ca * (R - 6 + hw), sa * R, R * (1 - 0.45 * (ca * ux + sa * uy))]); }
    ring.sort((p, q) => p[2] - q[2]);
    const cand = it.l.kind === 'area' ? [[0, 0], [0, -th], [0, th], [hw + 8, 0], [-hw - 8, 0]].concat(ring) : ring; // 腔室先試放在裡面，放不下再跟薄構造一樣拉引線
    for (const [ox, oy] of cand) {
      const b = { x0: it.ax + ox - hw, y0: it.ay + oy - th / 2, x1: it.ax + ox + hw, y1: it.ay + oy + th / 2 };
      if (b.x0 < 3 || b.x1 > w - 36 || b.y0 < 3 || b.y1 > h - 18) continue;
      if (boxes.some((o) => b.x0 < o.x1 + 3 && b.x1 > o.x0 - 3 && b.y0 < o.y1 + 3 && b.y1 > o.y0 - 3)) continue;
      if (items.some((o) => o !== it && o.ax > b.x0 - 3 && o.ax < b.x1 + 3 && o.ay > b.y0 - 3 && o.ay < b.y1 + 3)) continue;
      boxes.push(b); drawn.push(it.l.key);
      if (ox || oy) { const px = Math.max(b.x0, Math.min(b.x1, it.ax)), py = Math.max(b.y0, Math.min(b.y1, it.ay)); c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(it.ax, it.ay); c.lineTo(px, py); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(it.ax, it.ay); c.lineTo(px, py); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(it.ax, it.ay, 2.2, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = 3.5; c.strokeText(it.text, it.ax + ox, it.ay + oy + 0.5); c.fillStyle = '#fff'; c.fillText(it.text, it.ax + ox, it.ay + oy + 0.5);
      if (UI.flashKey === it.l.key && now < UI.flashUntil && (((UI.flashUntil - now) / 260) | 0) % 2 === 0) { c.strokeStyle = '#f0c040'; c.lineWidth = 2; c.strokeRect(b.x0 - 2, b.y0 - 2, tw + 4, th + 4); }
      break;
    }
  }
  c.restore(); UI.drawn = drawn;
  if (UI.flashKey && now < UI.flashUntil) setTimeout(() => UI.ctx.dirtyU(), 90); else UI.flashKey = null;
};
UI.labelsNow = () => UI.drawn.slice();
// V2.0：心臟跳動時標名跟著動。播放中每 100 ms 重算一次，暫停、逐格時馬上重算
UI.beatTick = () => { if (!BEAT.playing || performance.now() - labLast >= 100) labStale = true; };

// ---------- 功能目錄（⌘K） ----------
const G = (sel, pane, mtab, o) => () => reveal(sel, Object.assign({ pane, mtab }, o));
const FEATS = [
  { id: 'slide', g: '探頭', name: 'Slide 滑動', desc: '探頭在皮膚上移到新的位置；數字是沿皮膚走的距離（mm）。', kw: '移動 位置 平移', key: '1', go: G('[data-mode=slide]', 'right', 'ctl') },
  { id: 'rot', g: '探頭', name: 'Rotate 旋轉', desc: '位置不動，把 marker 轉到新的方向。', kw: '轉 marker 順時針 逆時針', key: '2', go: G('[data-mode=rot]', 'right', 'ctl') },
  { id: 'tilt', g: '探頭', name: 'Tilt 傾斜', desc: '位置不動，擺動探頭面，看同一條軸上的其他切面。', kw: '切面 前後', key: '3', go: G('[data-mode=tilt]', 'right', 'ctl') },
  { id: 'rock', g: '探頭', name: 'Rock 擺動', desc: '留在同一個切面內，朝 marker 或遠離 marker 擺動。', kw: '置中 延伸視野', key: '4', go: G('[data-mode=rock]', 'right', 'ctl') },
  { id: 'tee-move', g: '探頭', ver: 'V2.6', name: '經食道的探頭動作', desc: '切到經食道後，四顆動作鈕換成：進退・轉探頭、晶片角度（0–180°）、前屈・後屈、側屈；滑桿和方向鍵照用，3D 上不能拖探頭。', kw: 'TEE omniplane 多平面 advance withdraw turn anteflex retroflex 推進 後退 前屈 後屈 側屈 晶片 v2.6', key: '1–4', go: G('[data-mode=rot]', 'right', 'ctl') },
  { id: 'tee-where', g: '探頭', ver: 'V2.6', name: '探頭在食道哪一段', desc: '探頭動作區下方那一行：探頭在食道上段、食道中段或胃內，距門齒約幾公分（本頁設定），畫面右邊是病人的哪一側、波束朝哪裡。', kw: 'TEE 門齒 深度 cm 方位 經胃 v2.6', go: G('#mk', 'right', 'ctl') },
  { id: 'drag', g: '探頭', name: '拖探頭', desc: '在 3D 畫面拖探頭，做的是目前選的那個動作；拖空白處是轉視角。經食道時探頭在食道裡，不能拖，用滑桿或方向鍵。', kw: '滑鼠 觸控 拖曳', go: G('#stage') },
  { id: 'keys', g: '探頭', name: '鍵盤微調', desc: '方向鍵一次 1 mm 或 1°，按住 Shift 一次 5；鍵位表在操作說明裡。', kw: '方向鍵 快捷鍵', key: '←↑↓→', go: G('#bhelp') },
  { id: 'home', g: '探頭', name: '探頭回起點', desc: '四個動作的數值歸零，回到這個聲窗的起點；視角不動。', kw: '歸零 回原位', go: G('#home', 'right', 'ctl') },
  { id: 'win-plax', g: '聲窗', name: '胸骨旁・長軸起點', desc: '探頭放到胸骨左緣的肋間，切面沿左心室長軸。', kw: 'PLAX parasternal long axis', go: G('[data-win=plax]', 'left', 'left') },
  { id: 'win-a4c', g: '聲窗', name: '心尖・四腔起點', desc: '探頭放到心尖，四個腔同時看到。', kw: 'A4C apical four chamber', go: G('[data-win=a4c]', 'left', 'left') },
  { id: 'win-sc', g: '聲窗', ver: 'V2.4', name: '劍突下・四腔起點', desc: '探頭放到上腹部中線、劍突下方，波束朝病人左肩；深度預設 20 cm。Slide 沿上腹部的皮膚走。', kw: 'subcostal subxiphoid SC 劍突 肋下 上腹 肝 v2.4', go: G('[data-win=sc]', 'left', 'left') },
  { id: 'win-ssn', g: '聲窗', ver: 'V2.4', name: '胸骨上窩・主動脈弓起點', desc: '探頭放到胸骨柄上方的凹陷，波束朝腳側，看主動脈弓長軸；深度預設 12 cm。探頭往後壓入 20 mm（本頁設定）。', kw: 'suprasternal notch SSN 胸骨上 主動脈弓 arch v2.4', go: G('[data-win=ssn]', 'left', 'left') },
  { id: 'win-tee', g: '聲窗', ver: 'V2.6', name: '經食道・食道中段起點', desc: '探頭放進食道，停在左心房正後方，從後面往前看；3D 上骨架變半透明，看得到食道（示意管）、探頭與扇形。深度預設 15 cm。', kw: 'TEE transesophageal 經食道 食道 omniplane v2.6', go: G('[data-win=tee]', 'left', 'left') },
  { id: 'views', g: '標準切面', ver: 'V1.1', name: '標準切面一鍵到位', desc: 'ASE 2019 的經胸標準切面 17 個：胸骨旁 8 個、心尖 6 個、劍突下 2 個、胸骨上窩 1 個；按一下探頭擺到該切面。', kw: 'ASE standard view PLAX PSAX A4C A5C A2C A3C RV inflow outflow 短軸 subcostal suprasternal v1.1 v2.4', go: G('#views', 'left', 'left') },
  { id: 'views-tee', g: '標準切面', ver: 'V2.6', name: '經食道切面一鍵到位', desc: 'Reeves 2013 基本經食道檢查的 11 個切面：食道中段四腔、兩腔、長軸、升主動脈長軸與短軸、主動脈瓣短軸、右心室流入流出、雙腔靜脈、經胃乳頭肌中段短軸、降主動脈短軸與長軸；按一下探頭擺到該切面，深度一起換。切面卡列出做法和該看到的構造。', kw: 'TEE Reeves ME 4C 2C LAX AV SAX RV inflow outflow bicaval TG SAX 降主動脈 上腔靜脈 SVC v2.6', go: G('[data-view="me4c"]', 'left', 'left') },
  { id: 'v-psax-apex', g: '標準切面', ver: 'V2.4', name: '短軸・心尖層', desc: '左心室心尖三分之一的短軸。這個模型往腳側傾斜會被肋骨擋，改成往下滑一個肋間並往外側（本頁設定）；右心室還留一小塊。', kw: 'PSAX apex 心尖 短軸 v2.4', go: G('[data-view="psax-apex"]', 'left', 'left') },
  { id: 'v-a4c-rv', g: '標準切面', ver: 'V2.4', name: '右心室為主的四腔', desc: '從心尖四腔逆時針轉，讓右心室面積最大；右心室的徑線與面積在這個切面量。', kw: 'RV-focused A4C 右心室 focused v2.4', go: G('[data-view="a4c-rv"]', 'left', 'left') },
  { id: 'v-a4c-cs', g: '標準切面', ver: 'V2.4', name: '冠狀竇切面', desc: '從心尖四腔往後傾斜，冠狀竇呈管狀出現在原本二尖瓣的位置。冠狀竇是本頁刻出來的示意。', kw: 'coronary sinus CS 冠狀竇 v2.4', go: G('[data-view="a4c-cs"]', 'left', 'left') },
  { id: 'v-sc4c', g: '標準切面', ver: 'V2.4', name: '劍突下四腔', desc: '隔著肝看四個腔；波束和心房中隔、心室中隔垂直。', kw: 'SC 4C subcostal four chamber 劍突下 心房中隔 v2.4', go: G('[data-view="sc4c"]', 'left', 'left') },
  { id: 'v-scivc', g: '標準切面', ver: 'V2.4', name: '劍突下・下腔靜脈長軸', desc: '下腔靜脈以長軸穿過肝、進入右心房。模型沒有肝靜脈，也不模擬呼吸變化。', kw: 'SC IVC inferior vena cava 下腔靜脈 肝 v2.4', go: G('[data-view="scivc"]', 'left', 'left') },
  { id: 'v-ssn', g: '標準切面', ver: 'V2.4', name: '胸骨上窩・主動脈弓', desc: '升主動脈、主動脈弓、降主動脈連成拱形，下方是右肺動脈的橫切面。三條分支這個模型只切得到頭臂動脈。', kw: 'SSN arch aortic arch 主動脈弓 頭臂動脈 無名動脈 右肺動脈 v2.4', go: G('[data-view="ssn"]', 'left', 'left') },
  { id: 'vcheck', g: '標準切面', ver: 'V1.1', name: '該看到的構造（打勾）', desc: '每個切面列出 ASE 寫的該看到的構造；目前畫面有的打 ✓，沒有的 ○（心臟跳動時以舒張末期那一格判斷）；離開切面後照樣對照目前畫面。', kw: 'checklist 構造 清單 v1.1', go: G('#vcard', 'left', 'left') },
  { id: 'vwalk', g: '標準切面', ver: 'V2.2', name: '切面走過去', desc: '按切面時探頭從目前的位置轉、傾斜、滑過去，不直接跳，看得到轉了幾度、過了哪個肋間；途中任何操作都會停在半路。系統設「減少動態效果」時直接到位。', kw: '動畫 過場 走 walk animate v2.2', go: G('#views', 'left', 'left') },
  { id: 'vlater', g: '標準切面', ver: 'V1.1', name: '之後再做的切面', desc: '劍突下肝靜脈切面（模型沒有肝靜脈）、劍突下短軸、胸骨上窩的其他切面，這個模型還沒做。', kw: '肝靜脈 hepatic vein 劍突下短軸 subcostal 胸骨上 suprasternal v1.1', go: G('.vlater', 'left', 'left') },
  { id: 'notch', g: '聲窗', ver: 'V2.3', name: '胸骨旁起點靠近胸骨', desc: '起點在左第 3 肋間、胸骨左緣外 15 mm；心臟正前方的肺讓開（心臟切跡，本頁設定）。', kw: '心臟切跡 cardiac notch 肺 起點 v2.3', go: G('#info', 'left', 'left') },
  { id: 'sideskin', g: '探頭', ver: 'V2.3', name: '心尖 Slide 沿左側胸壁走', desc: '心尖聲窗的 Slide 改沿左側胸壁的皮膚走，四個方向都能走滿 60 mm；3D 皮膚不畫垂下的左手臂（左手舉起，本頁設定）。', kw: '腋 側胸 手臂 範圍 皮膚 v2.3', go: G('[data-mode=slide]', 'right', 'ctl') },
  { id: 'pos', g: '聲窗', name: '探頭位置資訊', desc: '探頭在第幾肋間、marker 與波束朝哪個方向。', kw: '肋間 方向', go: G('#mk', 'right', 'ctl') },
  { id: 'names', g: '超音波畫面', name: '構造名稱', desc: '在超音波畫面上標出看得到的腔室、瓣膜、大血管；被骨或肺擋住的不標。', kw: '標籤 標名 label', key: 'N', go: G('#bnames') },
  { id: 'newlabels', g: '超音波畫面', ver: 'V2.4', name: '新聲窗的構造名稱', desc: '多標冠狀竇（示意）、肝、下腔靜脈、升主動脈、主動脈弓、頭臂動脈；原有切面切到肝、下腔靜脈、冠狀竇時也會標。構造上色時腹部那一段下腔靜脈灰藍、降主動脈紅。', kw: '冠狀竇 肝 下腔靜脈 升主動脈 主動脈弓 頭臂動脈 CS IVC liver arch 標名 v2.4', key: 'N', go: G('#bnames') },
  { id: 'slco', g: '超音波畫面', ver: 'V2.2', name: '半月瓣閉合線', desc: '主動脈瓣、肺動脈瓣關閉時畫出三條對合線：短軸主動脈瓣層舒張期呈 Y 形，收縮期退到管壁（程序化示意，本頁設定）。', kw: '主動脈瓣 肺動脈瓣 Y 三瓣 對合 coaptation v2.2', go: G('[data-view="psax-av"]', 'left', 'left') },
  { id: 'speck', g: '超音波畫面', ver: 'V2.2', name: '斑點與亮度', desc: '心包最亮、瓣膜次之、心肌中等；越深斑點側向越寬、越糊（示意，本頁設定）。', kw: 'speckle 亮度 解析度 側向 v2.2', go: G('#cus', 'right', 'ctl') },
  { id: 'depth', g: '超音波畫面', name: '深度', desc: '畫面顯示到多深（8–24 cm）。', kw: 'depth cm', go: G('#depth', 'right', 'disp') },
  { id: 'gain', g: '超音波畫面', name: '增益', desc: '整張畫面的亮度。', kw: 'gain 亮度', go: G('#gain', 'right', 'disp') },
  { id: 'ribhint', g: '超音波畫面', name: '被肋骨擋住提示', desc: '一半以上的波束被肋骨聲影擋黑時，畫面中間出現一行黃字提示；關掉「肋骨聲影」就不出現。', kw: 'rib 肋骨 聲影 黑畫面 提示 v1.0b', go: G('#cov') },
  { id: 'bsh', g: '超音波畫面', name: '肋骨聲影', desc: '波束被肋骨擋住的地方變暗（本頁用模型算的示意）。', kw: 'shadow 骨', go: G('#bsh', 'right', 'disp') },
  { id: 'lsh', g: '超音波畫面', name: '肺遮蔽', desc: '波束經過肺的地方看不到後面（本頁用模型算的示意）。', kw: 'lung 肺', go: G('#lsh', 'right', 'disp') },
  { id: 'tint', g: '超音波畫面', name: '構造上色', desc: '把各個腔室、瓣膜、大血管染上顏色，附圖例。', kw: '顏色 圖例', go: G('#tint', 'right', 'disp') },
  { id: 'beat', g: '心臟跳動', ver: 'V2.0', name: '心臟跳動', desc: '心腔收縮舒張、瓣膜開合，超音波和 3D 一起動；60 bpm 固定（本頁設定示意）。系統設「減少動態效果」時開頁先暫停。', kw: 'beat 動態 收縮 舒張 cine v2.0', go: G('#beat') },
  { id: 'bplay', g: '心臟跳動', ver: 'V2.0', name: '播放／暫停', desc: '時間軸上的 ❚❚／▶。', kw: 'play pause 暫停 v2.0', key: '空白鍵', go: G('#bplay') },
  { id: 'bstep', g: '心臟跳動', ver: 'V2.0', name: '逐格', desc: '一次走 20 ms，先暫停再走；超過一個心動週期就繞回開頭。', kw: 'frame step 一格 v2.0', key: ', .', go: G('#bnext') },
  { id: 'bedes', g: '心臟跳動', ver: 'V2.0', name: '跳到舒張末期／收縮末期', desc: 'ED＝QRS 起點、心室最大；ES＝主動脈瓣關、心室最小。', kw: 'ED ES end-diastole end-systole v2.0', go: G('#bES') },
  { id: 'bspd', g: '心臟跳動', ver: 'V2.0', name: '慢放', desc: '1×、½×、¼× 三種速度；手機上是一顆鈕，按一下換一種。', kw: 'slow 慢動作 速度 v2.0', go: () => G(isMobile() ? '#bspc' : '[data-spd="0.25"]')() },
  { id: 'becg', g: '心臟跳動', ver: 'V2.0', name: '示意心電圖與時相', desc: '游標跟著心動週期走；上方色帶是各時相（等容收縮、射血、等容舒張、快速充填、舒張停滯、心房收縮）；點或拖心電圖跳到那個時間。', kw: 'ECG 心電圖 時相 cardiac cycle 拖曳 v2.0', go: G('#ecg') },
  { id: 'mm', g: 'M-mode', ver: 'V2.1', name: 'M-mode 開／關', desc: '超音波畫面上出現一條從探頭出發的游標線，下方的心電圖條換成「M-mode 掃描圖＋示意心電圖」（兩拍、共用時間軸）。預設關。', kw: 'mmode m mode 游標線 掃描圖 時間 v2.1', key: 'M', go: G('#bmm') },
  { id: 'mmpos', g: 'M-mode', ver: 'V2.1', name: '預設位置', desc: 'Ao／LA（主動脈根部與左心房）、二尖瓣、左心室三個在胸骨旁長軸，TAPSE 在心尖四腔；按一下先回到那個標準切面，再把游標線對過去。', kw: '主動脈根部 左心房 二尖瓣 左心室 TAPSE 三尖瓣環 preset v2.1', go: () => G(MM.on ? '#mmbar' : '#bmm')() },
  { id: 'mmcur', g: 'M-mode', ver: 'V2.1', name: '轉游標線', desc: '游標線固定從扇形頂點出發；在超音波畫面上按住拖曳改角度，桌面另有「游標線」滑桿（±44°）。3D 裡是一條金色的線。', kw: 'cursor 游標 角度 拖曳 v2.1', go: () => G(MM.on ? (isMobile() ? '#usbox' : '#mang') : '#bmm')() },
  { id: 'mmmeas', g: 'M-mode', ver: 'V2.1', name: '自動量測', desc: '依游標線穿過的構造自動量：左心室層 IVS、LVID、LVPW 的舒張末期與收縮末期值、FS、EF（Teichholz）；主動脈根部層 Ao、左心房前後徑；心尖四腔 TAPSE。量法照 ASE 2019；數值是本模型的幾何量，不是臨床量測。', kw: 'IVSd LVIDd LVPWd LVIDs FS EF Teichholz Ao LA TAPSE 量測 卡尺 v2.1', go: () => G(MM.on ? '#mmout' : '#bmm')() },
  { id: 'mmobl', g: 'M-mode', ver: 'V2.1', name: '游標線斜了的提示', desc: '游標線沒有垂直左心室長軸（或主動脈長軸）時，顯示偏離幾度、線性量測偏大多少；要量準得移動探頭。TAPSE 顯示游標線和運動方向的夾角與偏小多少。', kw: 'oblique 偏斜 垂直 偏大 高估 v2.1', go: () => G(MM.on ? '#mmout' : '#bmm')() },
  { id: 'mmlayer', g: 'M-mode', ver: 'V2.1', name: '分層標示與 ED／ES／E／A', desc: '掃描圖右邊標出游標線由淺到深穿過的構造；ED、ES 的直線和下方心電圖對齊；二尖瓣層在前葉上標 E、A（示意）。', kw: '標示 分層 E點 A點 ED ES 心電圖 v2.1', go: () => G(MM.on ? '#mm' : '#bmm')() },
  { id: 'mmseek', g: 'M-mode', ver: 'V2.1', name: '在掃描圖上跳時間', desc: '點或拖掃描圖，就跳到那個時間；播放、暫停、逐格、ED／ES、慢放和原本一樣。', kw: '時間游標 seek 暫停 逐格 v2.1', go: () => G(MM.on ? '#mm' : '#bmm')() },
  { id: 'dopc', g: 'Doppler', ver: 'V2.5', name: '彩色 Doppler 開／關', desc: '色框內的血流疊在超音波畫面上：紅色朝向探頭、藍色遠離探頭（不是動脈、靜脈），左上有色條與速度刻度。可以和 M-mode 或頻譜同時開。流場是示意。預設關。', kw: 'color doppler 彩色 都卜勒 色框 血流 紅 藍 v2.5', key: 'C', go: G('#bdc') },
  { id: 'doppw', g: 'Doppler', ver: 'V2.5', name: 'PW 脈衝波頻譜', desc: '量取樣容積那個深度的流速；頻譜圖畫在 M-mode 那一格、和心電圖共用時間軸，和 M-mode 互斥。流速超過 Nyquist 上限會混疊。', kw: 'pulsed wave pw 脈衝波 頻譜 spectral 取樣容積 混疊 aliasing nyquist E A VTI v2.5', key: 'P', go: G('#bdp') },
  { id: 'dopcw', g: 'Doppler', ver: 'V2.5', name: 'CW 連續波頻譜', desc: '量游標線上的最高流速，沒有 Nyquist 上限，但分不出深度；頻譜圖同樣畫在 M-mode 那一格。', kw: 'continuous wave cw 連續波 頻譜 最高流速 Vmax 逆流 v2.5', key: 'W', go: G('#bdw') },
  { id: 'doppre', g: 'Doppler', ver: 'V2.5', name: 'Doppler 預設位置', desc: '二尖瓣流入 PW、左心室流出道 PW、主動脈瓣 CW、三尖瓣逆流 CW、肺動脈 PW 五個；按一下先回到該用的標準切面，再把取樣點放過去。三尖瓣逆流用右心室為主的四腔、肺動脈取樣點在瓣的遠端（本頁設定）。', kw: '二尖瓣流入 mitral inflow LVOT 左心室流出道 主動脈瓣 三尖瓣逆流 TR 肺動脈 RVOT preset v2.5', go: () => G(DOP.color || DOP.spec ? '#dpbar' : '#bdc')() },
  { id: 'doppt', g: 'Doppler', ver: 'V2.5', name: '拖曳取樣點', desc: '在超音波畫面上按住拖曳：PW 的取樣容積、CW 游標線經過的點、色框的中心一起移動。M-mode 開著時拖曳歸 M-mode。3D 裡是一條綠色的線。', kw: 'sample volume 取樣容積 取樣點 游標線 色框 拖曳 v2.5', go: () => G(DOP.color || DOP.spec ? '#usbox' : '#bdc')() },
  { id: 'dopset', g: 'Doppler', ver: 'V2.5', name: '基線、色階、色框', desc: '基線下移／置中／上移（PW 混疊時移基線）；彩色速度刻度 ±40／±60／±80 cm/s；色框小／中／大。', kw: 'baseline 基線 scale 色階 速度刻度 色框 color box v2.5', go: () => G(DOP.color || DOP.spec ? '#dpbar' : '#bdc')() },
  { id: 'dopread', g: 'Doppler', ver: 'V2.5', name: '讀數、入射角與混疊提示', desc: '自動讀峰值流速（二尖瓣 E、A、E/A；收縮期 Vmax、VTI）、Nyquist 上限、波束和血流的夾角 θ 與 cos θ；夾角超過 20° 或 PW 混疊時提示。量法照 ASE 2019；流場與頻譜是示意，不是臨床量測，不列正常值。', kw: 'E A E/A Vmax VTI nyquist 夾角 cos 入射角 混疊 aliasing 量測 v2.5', go: () => G(DOP.spec ? '#dpout' : '#bdp')() },
  { id: 'bones', g: '3D 顯示', name: '拿掉骨架', desc: '胸骨、肋骨、肋軟骨一起開關；左欄可以分開勾。', kw: '胸骨 肋骨 肋軟骨 skeleton', go: G('[data-sv=bones]') },
  { id: 'cut', g: '3D 顯示', name: '沿掃描平面切開', desc: '把心臟和大血管沿探頭的掃描平面切開，只留離鏡頭遠的那一半。', kw: '剖面 切開 cutaway', go: G('[data-sv=cut]') },
  { id: 'face', g: '3D 顯示', ver: 'V2.2', name: '正對扇形', desc: '把 3D 鏡頭轉到垂直掃描平面、正對扇形，留在目前看的那一側；扇形被肋骨擋住時按旁邊的「骨架」拿掉骨架；按 ↺ 回預設視角。', kw: '視角 正面 垂直 鏡頭 v2.2', go: G('[data-sv=face]') },
  { id: 'skin', g: '3D 顯示', name: '皮膚', desc: '半透明皮膚的開關。', kw: 'skin', go: G('[data-sv=skin]') },
  { id: 'lungs', g: '3D 顯示', name: '肺', desc: '顯示兩側的肺，預設關。', kw: 'lung', go: G('[data-v=lungs]', 'left', 'left') },
  { id: 'vessels', g: '3D 顯示', name: '大血管', desc: '主動脈、肺動脈、靜脈。', kw: '主動脈 肺動脈 靜脈', go: G('[data-v=vessels]', 'left', 'left') },
  { id: 'liver', g: '3D 顯示', ver: 'V2.4', name: '肝', desc: '3D 裡顯示肝（半透明），劍突下聲窗隔著它看心臟。', kw: 'liver 肝臟 劍突下 v2.4', go: G('[data-v=liver]', 'left', 'left') },
  { id: 'fan', g: '3D 顯示', name: '扇形上貼超音波影像', desc: '3D 裡的掃描扇形直接貼上右邊的超音波影像。', kw: '扇面 掃描平面', go: G('[data-v=fan]', 'left', 'left') },
  { id: 'orbit', g: '3D 顯示', name: '轉視角與縮放', desc: '拖空白處轉視角；滾輪、觸控板捏合或兩指捏合縮放。', kw: 'zoom 旋轉 鏡頭', go: G('#stage') },
  { id: 'reset', g: '重設', name: '重設這個畫面', desc: '鏡頭、探頭、深度、增益回預設；開關和名稱不動。', kw: '回預設 reset', key: 'R', go: G('#brst') },
  { id: 'resetall', g: '重設', name: '全部重設（可復原）', desc: '所有開關、動作、聲窗都回到開頁狀態；8 秒內可以按「復原」。', kw: '回預設 還原 undo', go: G('#brm') },
  { id: 'basics', g: '介面', name: '基礎概念', desc: 'marker 與畫面左右、四個動作、聲窗、標準切面、畫面方位、M-mode、Doppler、經食道；內文的「▶ 片上看」會把探頭擺好。', kw: '教學 說明 入門', go: G('[data-tab=basics]', null, null, { stay: 1 }) },
  { id: 'feat', g: '介面', name: '功能目錄', desc: '就是這一頁：全部功能和它們在哪裡。', kw: '搜尋 找功能', key: '⌘K', go: G('#bfeat', null, null, { stay: 1 }) },
  { id: 'help', g: '介面', name: '操作說明', desc: '滑鼠、觸控、鍵盤的操作方式。', kw: '鍵位 快捷鍵', key: '?', go: G('#bhelp', null, null, { stay: 1 }) },
  { id: 'info', g: '介面', name: '來源與本頁設定', desc: '模型和文字的來源、哪些是本頁自己設定的。', kw: '出處 授權 ASE BodyParts3D', go: G('#binfo', null, null, { stay: 1 }) },
  { id: 'theme', g: '介面', name: '深色／淺色', desc: '預設跟系統；按一下手動切換。', kw: 'dark light 主題', go: G('#btheme', null, null, { stay: 1 }) },
  { id: 'fold', g: '介面', name: '收合左右欄', desc: '把左欄或右欄收成一條，3D 畫面變大；手機版改用底部三顆分頁鈕。', kw: '側欄 收起 展開', key: '[ ]', go: () => { if (isMobile()) reveal('#mtabs'); else reveal(folded('left') ? '.pstrip[data-unfold=left]' : '.pfold[data-fold=left]'); } }
].map((f) => Object.assign({ ver: 'V1.0' }, f));
const FNEW = [['win-tee', 'V2.6', '經食道聲窗：探頭放進食道，3D 上看得到食道、探頭與扇形'], ['tee-move', 'V2.6', '經食道的動作：進退・轉探頭、晶片角度 0–180°、前屈・後屈、側屈'], ['views-tee', 'V2.6', '經食道 11 個切面一鍵到位（Reeves 2013）'], ['tee-where', 'V2.6', '探頭在食道哪一段、距門齒約幾公分'], ['dopc', 'V2.5', '彩色 Doppler：疊在超音波畫面上，紅色朝向探頭、藍色遠離（示意）'], ['doppw', 'V2.5', 'PW 脈衝波頻譜：畫在 M-mode 那一格，會混疊'], ['dopcw', 'V2.5', 'CW 連續波頻譜：量游標線上的最高流速'], ['doppre', 'V2.5', 'Doppler 預設位置：二尖瓣、LVOT、主動脈瓣、三尖瓣逆流、肺動脈'], ['dopread', 'V2.5', '讀數與提示：E、A、Vmax、VTI、Nyquist、入射角、混疊']];
const STRUCTS = Object.keys(SN).map((k) => ({ key: k, name: sname(k), kw: { LV: 'left ventricle', LA: 'left atrium', RV: 'right ventricle', RA: 'right atrium', MV: 'mitral 僧帽瓣', TV: 'tricuspid', PV: 'pulmonary valve 肺動脈瓣', AV: 'aortic valve', Ao: 'aorta 主動脈根部', DAo: 'descending aorta', PA: 'pulmonary artery', pap: 'papillary muscle', IVS: 'interventricular septum', IAS: 'interatrial septum', peri: 'pericardium', CS: 'coronary sinus', liver: 'liver 肝臟', IVC: 'inferior vena cava 下腔靜脈', SVC: 'superior vena cava 上腔靜脈', AAo: 'ascending aorta', arch: 'aortic arch 主動脈弓', BCA: 'brachiocephalic innominate artery 無名動脈', LCCA: 'left common carotid artery', LSA: 'left subclavian artery' }[k] }));
const HINT = { RA: '標準切面「右心室流入」看得到。', TV: '標準切面「右心室流入」看得到。', Ao: '標準切面「心尖五腔」或「短軸・主動脈瓣層」看得到。', AV: '標準切面「心尖五腔」或「短軸・主動脈瓣層」看得到。', PA: '標準切面「短軸・大血管層」看得到。', PV: '胸骨旁・長軸起點就看得到。', LCCA: '標準切面都沒切到：起始處在「胸骨上窩・主動脈弓」的掃描面外。', LSA: '標準切面都沒切到：起始處在「胸骨上窩・主動脈弓」的掃描面外。', SVC: '經食道的「升主動脈短軸」或「雙腔靜脈」看得到。' };

// ---------- 標準切面（ASE 2019 經胸切面；本頁的角度是在這個模型上調出來的「本頁設定」） ----------
// sees：[中文名, 畫面標名的 key]；key 為 null＝ASE 有列、但本頁畫面不另外標名
const VIEWS = [
  { id: 'plax', g: '胸骨旁', win: 'plax', set: {}, name: '胸骨旁長軸', ab: 'PLAX', how: '胸骨左緣第 3–4 肋間，marker 朝病人右肩（約 9–10 點鐘）。', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['左心室流出道', null], ['主動脈瓣', 'AV'], ['心室中隔', 'IVS'], ['右心室', 'RV']] },
  { id: 'rvin', g: '胸骨旁', win: 'plax', set: { tilt: 20 }, name: '右心室流入', ab: 'RV inflow', how: '從長軸把探頭面往病人右髖傾斜。', sees: [['右心房', 'RA'], ['三尖瓣', 'TV'], ['右心室', 'RV']] },
  { id: 'rvout', g: '胸骨旁', win: 'plax', set: { tilt: -15, rot: 15 }, name: '右心室流出', ab: 'RV outflow', how: '從長軸往前傾斜，再稍微順時針轉。', sees: [['右心室流出道', 'RV'], ['肺動脈瓣', 'PV'], ['肺動脈', 'PA']] },
  { id: 'psax-gv', g: '胸骨旁', win: 'plax', set: { rot: 75, tilt: 11 }, name: '短軸・大血管層', ab: 'PSAX great vessels', how: '從長軸順時針轉約 90°（marker 朝病人左肩），再往頭側傾斜。', sees: [['主動脈', 'Ao'], ['右心房', 'RA'], ['右心室流出道', 'RV'], ['肺動脈瓣', 'PV'], ['肺動脈', 'PA'], ['肺動脈分支', null]] },
  { id: 'psax-av', g: '胸骨旁', win: 'plax', set: { rot: 80, tilt: 11 }, name: '短軸・主動脈瓣層', ab: 'PSAX AV', how: '從長軸順時針轉約 90°，往頭側傾斜到主動脈瓣出現；舒張期三個瓣葉的閉合線呈 Y 形。', sees: [['主動脈瓣', 'AV'], ['左心房', 'LA'], ['右心房', 'RA'], ['三尖瓣', 'TV'], ['右心室流出道', 'RV'], ['肺動脈瓣', 'PV'], ['心房中隔', 'IAS']] },
  { id: 'psax-mv', g: '胸骨旁', win: 'plax', set: { rot: 90, tilt: -2 }, name: '短軸・二尖瓣層', ab: 'PSAX MV', how: '短軸往腳側傾斜，到二尖瓣前後葉出現。', sees: [['右心室', 'RV'], ['心室中隔', 'IVS'], ['二尖瓣（前葉、後葉）', 'MV'], ['左心室', 'LV']] },
  { id: 'psax-pap', g: '胸骨旁', win: 'plax', set: { rot: 90, tilt: -25 }, name: '短軸・乳頭肌層', ab: 'PSAX pap', how: '從二尖瓣層再往腳側傾斜，到乳頭肌出現。', sees: [['右心室', 'RV'], ['心室中隔', 'IVS'], ['乳頭肌', 'pap'], ['左心室', 'LV']] },
  { id: 'psax-apex', g: '胸骨旁', win: 'plax', set: { sx: 40, sz: -35, rot: 90, tilt: -5, rock: 10 }, name: '短軸・心尖層', ab: 'PSAX apex', how: '從乳頭肌層再往腳側傾斜，或把探頭往下滑一、兩個肋間並往外側，到左心室心尖三分之一；右心室通常已不在畫面。', model: '這個模型往腳側傾斜會被肋骨擋，改成往下滑一個肋間（到左第 4 肋間）並往外側；右心室還留一小塊', sees: [['左心室（心尖三分之一）', 'LV']] },
  { id: 'a4c', g: '心尖', win: 'a4c', set: {}, name: '心尖四腔', ab: 'A4C', how: '心尖搏動處，marker 朝床面（約 4–5 點鐘），調到四個腔都看得到。', model: 'marker 約 3.4 點鐘（這個模型再往 4–5 點鐘轉就失去三尖瓣）', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['心室中隔', 'IVS'], ['右心室', 'RV'], ['三尖瓣', 'TV'], ['右心房', 'RA'], ['心房中隔', 'IAS']] },
  { id: 'a4c-rv', g: '心尖', win: 'a4c', set: { rot: -30 }, name: '右心室為主的四腔', ab: 'RV-focused A4C', how: '從四腔把探頭留在心尖、稍微逆時針轉，讓右心室面積最大；切面維持通過左心室中央，不要往前傾斜成五腔。右心室的徑線與面積在這個切面量。', sees: [['右心房', 'RA'], ['三尖瓣', 'TV'], ['右心室', 'RV'], ['左心房', 'LA'], ['左心室', 'LV']] },
  { id: 'a4c-cs', g: '心尖', win: 'a4c', set: { rot: -15, tilt: -10 }, name: '冠狀竇切面', ab: 'CS view', how: '從四腔往後傾斜，冠狀竇呈管狀，出現在左心室與左心房之間、原本二尖瓣的位置，終點在三尖瓣中隔葉與右心房交界附近。', model: '這個模型另外逆時針轉 15°，左心室才留在畫面；左心房已不在畫面；冠狀竇是示意', sees: [['冠狀竇', 'CS'], ['右心房', 'RA'], ['右心室', 'RV'], ['左心室', 'LV']] },
  { id: 'a5c', g: '心尖', win: 'a4c', set: { tilt: 6 }, name: '心尖五腔', ab: 'A5C', how: '從四腔往前傾斜，到左心室流出道、主動脈瓣、近端升主動脈出現。', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['心室中隔', 'IVS'], ['左心室流出道', null], ['主動脈瓣', 'AV'], ['右心房', 'RA'], ['右心室', 'RV']] },
  { id: 'a2c', g: '心尖', win: 'a4c', set: { rot: -120, tilt: -4 }, name: '心尖兩腔', ab: 'A2C', how: '從四腔逆時針轉約 60°，右心離開畫面。', model: '這個模型要逆時針轉 120°', sees: [['左心室', 'LV'], ['二尖瓣', 'MV'], ['左心房', 'LA']] },
  { id: 'a3c', g: '心尖', win: 'a4c', set: { rot: -145, tilt: -2 }, name: '心尖三腔（心尖長軸）', ab: 'A3C', how: '從兩腔再逆時針轉約 60°。', model: '這個模型從四腔逆時針轉 145°', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['左心室流出道', null], ['主動脈瓣', 'AV']] },
  { id: 'sc4c', g: '劍突下', win: 'sc', set: {}, name: '劍突下四腔', ab: 'SC 4C', how: '仰臥、腹肌放鬆（可屈膝），探頭放在劍突下，marker 朝病人左側（約 3 點鐘），波束朝病人左肩；吸氣後憋住影像較好。波束和心房中隔、心室中隔都垂直。', model: '模型是左側臥擺位，不是仰臥', sees: [['左心室', 'LV'], ['二尖瓣', 'MV'], ['右心室', 'RV'], ['三尖瓣', 'TV'], ['心房中隔', 'IAS'], ['心室中隔', 'IVS'], ['右心房', 'RA'], ['左心房', 'LA']] },
  { id: 'scivc', g: '劍突下', win: 'sc', set: { rot: -95, tilt: 8, rock: -20 }, name: '劍突下・下腔靜脈長軸', ab: 'SC IVC', how: '從劍突下四腔逆時針轉約 90°，再把波束朝向肝臟，讓下腔靜脈以長軸走幾公分後進入右心房；內徑在離右心房交界 1–2 cm 處量。', model: '模型沒有肝靜脈，也不模擬呼吸變化', sees: [['下腔靜脈', 'IVC'], ['肝', 'liver'], ['右心房', 'RA']] },
  { id: 'ssn', g: '胸骨上窩', win: 'ssn', set: {}, name: '胸骨上窩・主動脈弓', ab: 'SSN arch', how: '仰臥、肩下墊枕讓頭後仰、臉轉向左；探頭放在胸骨上窩，marker 先朝 12 點鐘，再順時針轉向左肩（約 1 點鐘），傾斜到通過右乳頭與左肩胛骨尖的平面。', model: '探頭往後壓入 20 mm（不壓的話半個扇形被胸骨柄擋）；模型是左側臥擺位，不是仰臥；三條分支這個掃描面只切到頭臂動脈，左頸總動脈、左鎖骨下動脈的起始處在掃描面外', sees: [['升主動脈', 'AAo'], ['主動脈弓', 'arch'], ['降主動脈', 'DAo'], ['頭臂動脈（無名動脈）', 'BCA'], ['右肺動脈（橫切面）', 'PA']] },
  // V2.6 經食道 11 個切面（Reeves 2013）。set 的意思換成：sz 進退 mm（＋推進）、sx 轉探頭 °（＋向左轉）、rot 晶片角度、tilt 前屈＋後屈−；depth＝到位時順便換的深度 mm（本頁設定）
  { id: 'me4c', g: '經食道', win: 'tee', set: { sz: 10, sx: 65, rot: 10, tilt: -15 }, depth: 150, bt: '食道中段四腔', name: '食道中段四腔', ab: 'ME 4C', how: '推進到左心房正後方（約 30–35 cm）；左右轉把二尖瓣與左心室置中；調深度看到心尖；晶片角度約 10–20°，轉到主動脈瓣與左心室流出道不在畫面、三尖瓣環最大；心尖較低，可能要輕微後屈。', model: '模型的心臟偏左、食道在中線，探頭要向左轉才對得到左心室', sees: [['左心房', 'LA'], ['右心房', 'RA'], ['心房中隔', 'IAS'], ['二尖瓣', 'MV'], ['三尖瓣', 'TV'], ['左心室', 'LV'], ['右心室', 'RV'], ['心室中隔', 'IVS']] },
  { id: 'me2c', g: '經食道', win: 'tee', set: { sz: 10, sx: 78, rot: 90, tilt: -15 }, depth: 150, bt: '食道中段兩腔', name: '食道中段兩腔', ab: 'ME 2C', how: '從四腔把晶片角度往前轉到 80–100°，轉到右心室消失。', model: '探頭比食道中段四腔再向左轉一點，右心室才會離開畫面', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['左心耳', null], ['冠狀竇（短軸）', 'CS']] },
  { id: 'melax', g: '經食道', win: 'tee', set: { sz: -8, sx: 55, rot: 140, tilt: -15 }, depth: 150, bt: '食道中段長軸', name: '食道中段長軸', ab: 'ME LAX', how: '從兩腔把晶片角度再往前轉到 120–160°，轉到左心室流出道與主動脈瓣出現。', sees: [['左心房', 'LA'], ['二尖瓣', 'MV'], ['左心室', 'LV'], ['左心室流出道', null], ['主動脈瓣', 'AV'], ['近端升主動脈', 'Ao']] },
  { id: 'mealax', g: '經食道', win: 'tee', set: { sz: -30, sx: 30, rot: 110, tilt: -10 }, depth: 120, bt: '升主動脈長軸', name: '食道中段升主動脈長軸', ab: 'ME Asc Ao LAX', how: '從食道中段長軸把探頭後退，看到升主動脈的長軸；右肺動脈貼著食道、在升主動脈後方。', model: 'Reeves 沒有列這個切面的角度，這裡的角度是本頁設定', sees: [['升主動脈（長軸）', 'Ao'], ['右肺動脈（短軸）', 'PA']] },
  { id: 'measax', g: '經食道', win: 'tee', set: { sz: -48, sx: 25, rot: 20, tilt: -20 }, depth: 120, bt: '升主動脈短軸', name: '食道中段升主動脈短軸', ab: 'ME Asc Ao SAX', how: '在升主動脈的高度把晶片角度轉回 20–40°。', sees: [['升主動脈（短軸）', 'Ao'], ['主肺動脈與右肺動脈', 'PA'], ['肺動脈瓣', 'PV'], ['上腔靜脈（短軸）', 'SVC']] },
  { id: 'meavsax', g: '經食道', win: 'tee', set: { sz: -15, sx: 45, rot: 42, tilt: -8 }, depth: 120, bt: '主動脈瓣短軸', name: '食道中段主動脈瓣短軸', ab: 'ME AV SAX', how: '從升主動脈短軸把探頭推進到主動脈瓣的高度。左冠瓣在後、畫面右邊；無冠瓣靠心房中隔；右冠瓣在前、靠右心室流出道。', model: 'Reeves 沒有列這個切面的角度，這裡的角度是本頁設定；主動脈瓣是示意，三個瓣尖不分開標', sees: [['主動脈瓣', 'AV'], ['左心房', 'LA'], ['右心房', 'RA'], ['三個瓣尖', null]] },
  { id: 'mervio', g: '經食道', win: 'tee', set: { sz: -14, sx: 45, rot: 70, tilt: -10 }, depth: 140, bt: '右心室流入流出', name: '食道中段右心室流入流出', ab: 'ME RV In-Out', how: '從升主動脈短軸推進並向右轉把三尖瓣置中，晶片角度往前轉到 60–90°，轉到右心室流出道與肺動脈瓣出現。右心室游離壁在畫面左邊、流出道在右邊。', sees: [['左心房', 'LA'], ['右心房', 'RA'], ['三尖瓣', 'TV'], ['右心室', 'RV'], ['肺動脈瓣', 'PV'], ['主肺動脈', 'PA']] },
  { id: 'mebic', g: '經食道', win: 'tee', set: { sz: 18, sx: 15, rot: 110, tilt: -20 }, depth: 120, bt: '雙腔靜脈', name: '食道中段雙腔靜脈', ab: 'ME Bicaval', how: '從右心室流入流出把晶片角度往前轉到 90–110°，並把探頭向右轉。', sees: [['左心房', 'LA'], ['右心房', 'RA'], ['心房中隔', 'IAS'], ['上腔靜脈', 'SVC'], ['下腔靜脈', 'IVC'], ['右心耳', null]] },
  { id: 'tgsax', g: '經食道', win: 'tee', set: { sz: 158, sx: 0, rot: 15, tilt: -5 }, depth: 120, bt: '經胃乳頭肌短軸', name: '經胃乳頭肌中段短軸', ab: 'TG Mid-Pap SAX', how: '從食道中段四腔（0°）推進入胃，前屈貼住胃壁，晶片角度維持 0°。看到腱索就再推進或減少前屈；看不到乳頭肌就是太深，要後退或增加前屈。', model: '模型沒有胃：進胃那段路徑貼在左心室下壁底下，換能器面自動轉朝上，頁面上不用再加前屈；晶片角度用 15°、後屈 5°（0° 時這個模型的遠場會切到肺動脈瓣）；距門齒的深度比 Reeves 寫的 40–45 cm 深', sees: [['左心室（短軸）', 'LV'], ['乳頭肌', 'pap']] },
  { id: 'dasax', g: '經食道', win: 'tee', set: { sz: -8, sx: 115, rot: 0, tilt: 20 }, depth: 60, bt: '降主動脈短軸', name: '降主動脈短軸', ab: 'Desc Ao SAX', how: '從食道中段四腔把探頭向左轉到降主動脈出現，晶片角度 0°；深度調淺；推進、後退可以看整條降主動脈。', sees: [['降主動脈（圓形截面）', 'DAo']] },
  { id: 'dalax', g: '經食道', win: 'tee', set: { sz: -8, sx: 115, rot: 90, tilt: 20 }, depth: 60, bt: '降主動脈長軸', name: '降主動脈長軸', ab: 'Desc Ao LAX', how: '在降主動脈短軸的位置，把晶片角度轉到約 90°。', sees: [['降主動脈（長軸）', 'DAo']] }
];
const VLATER = ['劍突下肝靜脈切面：模型沒有肝靜脈', '劍突下短軸、胸骨上窩的其他切面（ASE 附錄）'];
const vset = (v) => Object.assign({ sx: 0, sz: 0, rot: 0, tilt: 0, rock: 0 }, v.set);
UI.viewNow = () => VIEWS.find((v) => v.win === S.win && Object.entries(vset(v)).every(([k, x]) => S[k] === x));
UI.VIEWS = VIEWS;
let vsel = null;
// V2.2：按切面時探頭「走過去」。同一個聲窗從目前的位置走，換聲窗先到新聲窗的起點再走；鏡頭一起滑到該聲窗的預設視角。
// opt.instant（M-mode 預設位置）、系統設 reduced-motion、分頁在背景時直接到位。使用者一操作就停在半路（stopWalk）。用 setTimeout 不用 rAF：預覽窗格隱藏時 rAF 不跑。
let walk = null; const WK = ['sx', 'sz', 'rot', 'tilt', 'rock'];
function stopWalk() { if (!walk) return; clearTimeout(walk.tm); walk = null; UI.walking = null; if (UI.ctx) UI.ctx.apply(); }
UI.stopWalk = stopWalk; UI.walking = null;
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, stopWalk, { capture: true, passive: true });
function goView(id, opt) {
  const v = VIEWS.find((x) => x.id === id); if (!v || !UI.ctx) return;
  if (walk) { clearTimeout(walk.tm); walk = null; UI.walking = null; }
  vsel = id; setTab('sim'); const to = vset(v);
  if ((opt && opt.instant) || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { UI.ctx.setWin(v.win, true); Object.assign(S, to); if (v.depth) S.depth = v.depth; UI.ctx.apply(); }
  else {
    if (S.win !== v.win) UI.ctx.setWin(v.win, false);
    if (v.depth) S.depth = v.depth;
    const from = {}; WK.forEach((k) => { from[k] = S[k]; });
    const span = Math.max(Math.abs(to.rot - from.rot), Math.abs(to.tilt - from.tilt) * 2, Math.abs(to.rock - from.rock) * 2, Math.hypot(to.sx - from.sx, to.sz - from.sz) * 2);
    const camTo = UI.ctx.viewLerp(v.win), ms = Math.min(1500, 450 + span * 7), t0 = performance.now(), me = walk = { id, tm: 0 }; UI.walking = id;
    const step = () => { if (walk !== me) return; const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k);
      WK.forEach((key) => { S[key] = k >= 1 ? to[key] : Math.round((from[key] + (to[key] - from[key]) * e) * 10) / 10; }); camTo(e);
      if (k >= 1) { walk = null; UI.walking = null; } else me.tm = setTimeout(step, 16);
      UI.ctx.apply(); };
    step();
  }
  if (isMobile()) $('#usbox').scrollIntoView({ block: 'nearest' });
}
UI.goView = goView;
const WNAME = { plax: '胸骨旁', a4c: '心尖', sc: '劍突下', ssn: '胸骨上窩', tee: '經食道' };
const setTxt = (v) => { const s = v.set, sg = (x) => (x > 0 ? '+' : '−') + Math.abs(x) + '°', a = [];
  if (v.win === 'tee') { if (s.sz) a.push((s.sz > 0 ? '推進 ' : '後退 ') + Math.abs(s.sz) + ' mm'); if (s.sx) a.push('向' + (s.sx > 0 ? '左' : '右') + '轉 ' + Math.abs(s.sx) + '°'); a.push('晶片角度 ' + (s.rot || 0) + '°'); if (s.tilt) a.push((s.tilt > 0 ? '前屈 ' : '後屈 ') + Math.abs(s.tilt) + '°'); if (s.rock) a.push('側屈 ' + sg(s.rock)); if (v.depth) a.push('深度 ' + v.depth / 10 + ' cm');
    return (v.model ? v.model + '；' : '') + '從經食道起點（左心房後面）' + a.join('、'); }
  if (s.sx) a.push('Slide 往病人' + (s.sx > 0 ? '左 ' : '右 ') + Math.abs(s.sx) + ' mm'); if (s.sz) a.push('Slide 往' + (s.sz > 0 ? '頭側 ' : '腳側 ') + Math.abs(s.sz) + ' mm');
  if (s.rot) a.push('Rotate ' + sg(s.rot)); if (s.tilt) a.push('Tilt ' + sg(s.tilt)); if (s.rock) a.push('Rock ' + sg(s.rock));
  return (v.model ? v.model + '；' : '') + WNAME[v.win] + '起點' + (a.length ? ' ' + a.join('、') : '，不用動'); };
function renderViews() {
  const now = UI.viewNow(), cur = now || VIEWS.find((x) => x.id === vsel);   // 符合哪個切面就顯示哪個；離開了就留最後選的那個，打勾對照目前畫面
  $$('#views [data-view]').forEach((b) => { const on = !!now && b.dataset.view === now.id; if (on && !b.classList.contains('on') && !isMobile()) setTimeout(() => b.scrollIntoView({ block: 'nearest' }), 30);   /* V2.6：切面鈕多到要捲，新選中的那顆捲進左欄看得到的範圍 */ b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const box = $('#vcard'); if (!box) return;
  if (!cur) { box.innerHTML = '<p class="vdim">按上面的切面，探頭會擺到該切面，這裡列出該看到的構造。</p>'; return; }
  const here = UI.ctx ? new Set(atED(() => computeLabels(UI.ctx.pose(), S.depth, S.bsh, S.lsh)).map((l) => l.key)) : new Set(), at = (!!now && now.id === cur.id) || UI.walking === cur.id;
  box.innerHTML = '<div class="vh"><b>' + esc(cur.name) + '</b> <span class="vab">' + esc(cur.ab) + '</span></div>' + (at ? '' : '<button data-view="' + cur.id + '" class="vback">已離開這個切面・按這裡回去</button>') +
    '<p><span class="vt">做法（' + (cur.win === 'tee' ? 'Reeves 2013' : 'ASE') + '）</span>' + esc(cur.how) + '</p>' +
    '<p><span class="vt">本頁設定</span>' + esc(setTxt(cur)) + '</p>' +
    '<div class="vt">該看到的構造（' + (cur.win === 'tee' ? 'Reeves 2013' : 'ASE') + '）' + (at ? '' : '・對照目前畫面') + '</div><ul class="vsee">' + cur.sees.map(([n, k]) => '<li class="' + (!k ? 'nk' : here.has(k) ? 'ok' : 'no') + '">' + (!k ? '–' : here.has(k) ? '✓' : '○') + ' ' + esc(n) + (!k ? '<small>畫面不另標</small>' : '') + '</li>').join('') + '</ul>';
}
UI.renderViews = renderViews;
(function buildViews() {
  const el = $('#views'); if (!el) return;
  el.innerHTML = ['胸骨旁', '心尖', '劍突下', '胸骨上窩', '經食道'].map((g) => '<div class="vg">' + g + (g === '經食道' ? '（Reeves 2013）' : '') + '</div><div class="vgrid">' + VIEWS.filter((v) => v.g === g).map((v) => '<button data-view="' + v.id + '" title="' + esc(v.ab) + '" aria-pressed="false">' + esc(v.bt || v.name.replace('（心尖長軸）', '').replace(/^(劍突下|胸骨上窩)・/, '')) + '</button>').join('') + '</div>').join('') +
    '<details class="vlater"><summary>之後再做的切面</summary><ul>' + VLATER.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></details>';
  $('#left').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) goView(b.dataset.view); });
})();
UI.go = (id) => { const f = FEATS.find((x) => x.id === id); if (f) f.go(); };
const frow = (f, note) => '<div class="frow"><div class="ft"><b>' + esc(f.name) + '</b>' + (f.key ? '<kbd>' + esc(f.key) + '</kbd>' : '') + '<span class="fv">' + f.ver + '</span><p>' + esc(note || f.desc) + '</p></div><button data-go="' + f.id + '">帶我去</button></div>';
function renderFeats(q) {
  q = (q || '').trim().toLowerCase(); const body = $('#fbody');
  if (!q) {
    const groups = [...new Set(FEATS.map((f) => f.g))], open = isMobile() ? '' : ' open';
    body.innerHTML = '<details open><summary>最近新增</summary>' + FNEW.map(([id, v, t]) => { const f = FEATS.find((x) => x.id === id); return frow(Object.assign({}, f, { ver: v }), t); }).join('') + '</details>' + groups.map((g) => '<details' + open + '><summary>' + g + '</summary>' + FEATS.filter((f) => f.g === g).map((f) => frow(f)).join('') + '</details>').join('');
    return;
  }
  const hit = (s) => s.toLowerCase().includes(q), fs = FEATS.filter((f) => hit([f.name, f.desc, f.kw, f.ver, f.key || '', f.g].join(' '))), ss = STRUCTS.filter((s) => hit(s.name + ' ' + s.kw + ' ' + s.key));
  body.innerHTML = '<details open><summary>功能（' + fs.length + '）</summary>' + (fs.map((f) => frow(f)).join('') || '<p class="none">沒有符合的功能</p>') + '</details><details open><summary>構造（' + ss.length + '）</summary>' + (ss.map((s) => '<div class="frow"><div class="ft"><b>' + esc(s.name) + '</b><p>在超音波畫面上找這個構造</p></div><button data-st="' + s.key + '">帶我去</button></div>').join('') || '<p class="none">沒有符合的構造</p>') + '</details>';
}
function openFeat() { const d = openDlg('dfeat'), q = $('#fq'); q.value = ''; renderFeats(''); $('#fbody').scrollTop = 0; if (!isMobile()) q.focus(); return d; }
$('#fq').oninput = (e) => renderFeats(e.target.value);
$('#fbody').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) UI.go(b.dataset.go); else if (b.dataset.st) goStruct(b.dataset.st); });
function goStruct(key) {
  closeDlgs(); setTab('sim'); const nm = sname(key);
  if (!UI.ctx) return;
  const here = atED(() => computeLabels(UI.ctx.pose(), S.depth, S.bsh, S.lsh)).some((l) => l.key === key);
  if (here && !UI.names) { toast('「' + nm + '」在目前的畫面裡；按 N 或「名稱」鈕把名稱打開'); flash($('#bnames')); return; }
  if (here) { UI.flashKey = key; UI.flashUntil = performance.now() + 1700; labStale = true; UI.ctx.dirtyU(); requestAnimationFrame(() => requestAnimationFrame(() => { if (!UI.drawn.includes(key)) toast('「' + nm + '」在目前的畫面裡，但名稱排不下；把深度調小或移開旁邊的構造'); })); if (isMobile()) $('#usbox').scrollIntoView({ block: 'nearest' }); return; }
  for (const v of VIEWS.filter((x) => x.sees.some((s) => s[1] === key)).concat(VIEWS)) if (labelsAtStart(v.win, v.depth ? Object.assign({ depth: v.depth }, v.set) : v.set).includes(key)) { /* 先找清單有列這個構造的切面（例：下腔靜脈先指到劍突下） */ toast('目前的畫面沒有「' + nm + '」；標準切面「' + v.name + '」看得到'); reveal('[data-view="' + v.id + '"]', { pane: 'left', mtab: 'left' }); return; }
  toast('目前的畫面沒有「' + nm + '」。' + (HINT[key] || '各個標準切面也看不到，要自己移動探頭找。'), { ms: 7000 });
}
UI.goStruct = goStruct;

// ---------- 基礎概念 ----------
let bi = 0;
function renderBasics(i) {
  const B = window.BASICS || []; if (!B.length) return;
  if (i == null) { const id = LS.get('basics', B[0].id); i = Math.max(0, B.findIndex((b) => b.id === id)); }
  bi = i; const b = B[i];
  $('#bnav').innerHTML = B.map((x, j) => '<button data-b="' + j + '"' + (j === i ? ' class="on" aria-current="true"' : '') + '>' + (j + 1) + '　' + esc(x.title) + '</button>').join('');
  $('#bart').innerHTML = '<h2>' + esc(b.title) + '</h2>' + b.html + '<div id="bpn">' + (i > 0 ? '<button data-b="' + (i - 1) + '">‹ ' + esc(B[i - 1].title) + '</button>' : '<span></span>') + (i < B.length - 1 ? '<button data-b="' + (i + 1) + '">' + esc(B[i + 1].title) + ' ›</button>' : '<span></span>') + '</div>';
  const ok = !!(UI.ctx && WIN.plax), fill = { plax: () => icsName(WIN.plax.x, WIN.plax.z) + '、胸骨緣外 ' + WIN.plax.lat.toFixed(0) + ' mm', a4c: () => icsNameP(WIN.a4c.O) };
  $$('#bart [data-fill]').forEach((e) => { e.textContent = ok && fill[e.dataset.fill] ? fill[e.dataset.fill]() : '（載入後顯示）'; });
}
$('#basics').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.b != null) { const i = +b.dataset.b; LS.set('basics', window.BASICS[i].id); renderBasics(i); $('#basics').scrollTop = 0; $('#bart').scrollIntoView({ block: 'start' }); return; }
  const d = b.dataset.demo && window.BASICS[bi].demos[b.dataset.demo]; if (!d || !UI.ctx) return;
  if (d.dop) { setTab('sim'); DOP.preset(d.dop, true); if (d.spec) DOP.setSpec(d.spec); toast(d.msg, { ms: 7000 }); return; }   // 片上看 Doppler：到預設位置，不記成使用者的選擇
  if (d.mm) { setTab('sim'); MM.preset(d.mm, true); toast(d.msg, { ms: 7000 }); return; }   // 片上看 M-mode：開 M-mode 並到預設位置，不記成使用者的選擇
  if (d.view) { goView(d.view); toast(d.msg, { ms: 6000 }); if (!isMobile() && folded('left')) setFold('left', 0); return; }
  setTab('sim'); UI.ctx.setWin(d.win, true); Object.assign(S, d.set || {}); if (d.mode) S.mode = d.mode; UI.ctx.apply(); toast(d.msg, { ms: 7000 }); // 片上看：把探頭擺好，不記成使用者的選擇
});

// ---------- 鍵盤 ----------
addEventListener('keydown', (e) => {
  const k = e.key;
  if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') { e.preventDefault(); if ($('#dfeat').open) $('#dfeat').close(); else openFeat(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const a = document.activeElement, tag = a ? a.tagName : '', range = tag === 'INPUT' && a.type === 'range';
  if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && !['range', 'checkbox', 'button'].includes(a.type)) || (a && a.isContentEditable) || $('dialog[open]')) return;
  if (k === '?') { openDlg('dhelp'); return; }
  if (k === '/') { e.preventDefault(); openFeat(); $('#fq').focus(); return; }
  if (!UI.ctx || $('#app').dataset.tab !== 'sim') return;
  const c = UI.ctx, lk = k.toLowerCase();
  if (k === ' ') { e.preventDefault(); BEAT.play(); return; }
  if (k === ',' || k === '.') { e.preventDefault(); BEAT.step(k === ',' ? -1 : 1); return; }
  if (lk === 'r') { c.resetView(); return; }
  if (lk === 'n') { UI.setNames(!UI.names); return; }
  if (lk === 'm') { MM.toggle(); return; }
  if (lk === 'c') { DOP.toggle('c'); return; }
  if (lk === 'p') { DOP.toggle('pw'); return; }
  if (lk === 'w') { DOP.toggle('cw'); return; }
  if (k === '[' || k === ']') { if (!isMobile()) { const s = k === '[' ? 'left' : 'right'; setFold(s, !folded(s), true); } return; }
  if ('1234'.includes(k) && k.length === 1) { S.mode = ['slide', 'rot', 'tilt', 'rock'][+k - 1]; LS.set('mode', S.mode); c.apply(); return; }
  if (!k.startsWith('Arrow') || range) return;
  const st = e.shiftKey ? 5 : 1, dx = k === 'ArrowRight' ? st : k === 'ArrowLeft' ? -st : 0, dy = k === 'ArrowUp' ? st : k === 'ArrowDown' ? -st : 0, lim = c.lim(), tee = !!WIN[S.win].tee, cl = (v, q) => Math.max(lim[q][0], Math.min(lim[q][1], v));   // V2.6：範圍跟著聲窗換；經食道的進退・轉探頭方向鍵反過來（↓ 推進、← 向左轉）
  e.preventDefault();
  if (S.mode === 'slide') { const nx = cl(S.sx + (tee ? -dx : dx), 'sx'), nz = cl(S.sz + (tee ? -dy : dy), 'sz'); if (c.reach(nx, nz)) { S.sx = nx; S.sz = nz; } else { toast('這個方向走不過去（胸壁以外）', { ms: 1800 }); return; } }
  else if (S.mode === 'rot') { if (!dx) return; S.rot = cl(S.rot + dx, 'rot'); }
  else if (S.mode === 'tilt') { if (!dy) return; S.tilt = cl(S.tilt + dy, 'tilt'); }
  else { if (!dx) return; S.rock = cl(S.rock + dx, 'rock'); }
  c.apply();
});

// ---------- 開頁狀態（app.js 載完資料會再叫 UI.ready） ----------
{ const f = LS.get('folds', {}); if (f.left) setFold('left', 1); if (f.right) setFold('right', 1); const m = LS.get('mtab', 'ctl'); setMtab(['ctl', 'left', 'disp', ''].includes(m) ? m : 'ctl'); setTab(LS.get('tab', 'sim')); themeUI(); }
UI.ready = (ctx) => { UI.ctx = ctx; themeUI(); if ($('#app').dataset.tab === 'basics') renderBasics(bi); };
UI.setTab = setTab; UI.setFold = setFold; UI.setMtab = setMtab; UI.toast = toast; UI.openFeat = openFeat; UI.FEATS = FEATS;
