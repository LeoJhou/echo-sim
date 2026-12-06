'use strict';
// 基礎概念八節。內容以 ASE 2019 指引（Mitchell et al., JASE 2019;32:1-64）為準，用中文改寫；指引沒寫的標「本頁設定」。
// demo 鈕：<button class="demo" data-demo="名稱">；demos[名稱] = { win, set, mode, msg }，由 ui.js 把探頭擺好。
window.BASICS = [
  {
    id: 'marker', title: 'Marker 與畫面左右',
    html: `
<p>探頭側面有一個方位標記（orientation index marker）。ASE 2019 指引描述每個切面時，都用「marker 指向哪裡」來說明探頭怎麼拿。</p>
<figure>
<svg viewBox="0 0 520 190" role="img" aria-label="探頭上的 marker 對應畫面上的圓點">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="70" y="14" width="44" height="70" rx="8"/><path d="M62 84h60l-6 16h-48z"/>
    <path d="M92 100L40 176A92 92 0 0 0 144 176Z" stroke-dasharray="4 4"/>
    <path d="M232 95h56m-8-6l8 6-8 6"/>
    <rect x="320" y="12" width="184" height="166" rx="8"/>
    <path d="M412 30L342 160A148 148 0 0 0 482 160Z"/>
  </g>
  <rect x="110" y="30" width="7" height="26" rx="3.5" fill="var(--acc)"/>
  <circle cx="474" cy="30" r="6" fill="var(--acc)"/>
  <g font-size="12" fill="currentColor">
    <text x="124" y="47" fill="var(--acc)">marker</text>
    <text x="146" y="150" fill="var(--acc)">marker 側</text>
    <text x="4" y="150" fill="var(--dim)">另一側</text>
    <text x="428" y="56" fill="var(--acc)">marker 側</text>
    <text x="336" y="56" fill="var(--dim)">另一側</text>
    <text x="394" y="172" fill="var(--dim)">遠場</text>
    <text x="30" y="30" fill="var(--dim)">探頭</text><text x="330" y="30" fill="var(--dim)">畫面</text>
  </g>
</svg>
<figcaption>探頭 marker 那一側的組織，畫在畫面有圓點的那一側。</figcaption>
</figure>
<p><span class="set">本頁設定</span>：marker 那一側畫在畫面右邊，畫面右上角的青綠色圓點就是 marker 側；3D 探頭上的青綠色標記是 marker。</p>
<h3>兩個起點切面的 marker 方向</h3>
<ul>
  <li><b>胸骨旁長軸</b>：marker 指向病人右肩（約 9–10 點鐘方向）。影像上 marker 側是頭側。</li>
  <li><b>心尖四腔</b>：marker 朝床面（約 4–5 點鐘方向）。心臟左側的構造在畫面右邊，右側的構造在畫面左邊。<span class="set">本頁設定</span>：這個模型的起點 marker 約在 3.4 點鐘，再往 4–5 點鐘轉就失去三尖瓣。</li>
</ul>
<p>
  <button class="demo" data-demo="plax0">▶ 片上看：胸骨旁長軸的 marker</button>
  <button class="demo" data-demo="a4c0">▶ 片上看：心尖四腔的 marker</button>
  <button class="demo" data-demo="a4cflip">▶ 片上看：marker 轉 180°，畫面左右對調</button>
</p>`,
    demos: {
      plax0: { win: 'plax', msg: '胸骨旁長軸起點：3D 探頭上的青綠色標記朝病人右肩，畫面右上的圓點是同一側。' },
      a4c0: { win: 'a4c', msg: '心尖四腔起點：左心室在畫面右邊（marker 側），右心室在左邊。' },
      a4cflip: { win: 'a4c', set: { rot: 180 }, mode: 'rot', msg: 'Rotate 180°：切面沒變，marker 換到另一邊，左心室跑到畫面左邊。把 Rotate 拉回 0 就復原。' }
    }
  },
  {
    id: 'moves', title: '四個動作',
    html: `
<p>ASE 2019 指引把探頭的操作分成幾個動作。本頁做了前四個，每個動作各有一條滑桿，也可以直接在 3D 上拖探頭。</p>
<figure>
<svg viewBox="0 0 520 150" role="img" aria-label="Slide、Rotate、Tilt、Rock 四個動作的示意">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M10 104h110M140 104h110M270 104h110M400 104h110" stroke="var(--dim)"/>
    <rect x="52" y="52" width="26" height="52" rx="5"/>
    <path d="M22 40h86m-8-6l8 6-8 6M30 34l-8 6 8 6" stroke="var(--acc)"/>
    <circle cx="195" cy="74" r="22"/><path d="M195 52v-9" stroke="var(--acc)" stroke-width="4"/>
    <path d="M226 62a34 34 0 0 1-9 40m10-3l-10 3-1-10" stroke="var(--acc)"/>
    <rect x="318" y="48" width="14" height="56" rx="5" transform="rotate(-18 325 104)"/>
    <rect x="318" y="48" width="14" height="56" rx="5" transform="rotate(18 325 104)" stroke-dasharray="4 4"/>
    <path d="M300 34q25-12 50 0m-9-7l9 7-11 3" stroke="var(--acc)"/>
    <path d="M325 104l-14 36M325 104l14 36" stroke="var(--dim)" stroke-dasharray="3 3"/>
    <rect x="437" y="50" width="36" height="54" rx="6" transform="rotate(-14 455 104)"/>
    <rect x="437" y="50" width="36" height="54" rx="6" transform="rotate(14 455 104)" stroke-dasharray="4 4"/>
    <path d="M428 34q27-12 54 0m-9-7l9 7-11 3" stroke="var(--acc)"/>
  </g>
  <g font-size="12" fill="currentColor" text-anchor="middle">
    <text x="65" y="128">Slide 滑動</text><text x="195" y="128">Rotate 旋轉</text><text x="325" y="20">Tilt 傾斜</text><text x="455" y="20">Rock 搖擺</text>
    <text x="65" y="144" fill="var(--dim)">換位置</text><text x="195" y="144" fill="var(--dim)">從尾端看，轉 marker</text><text x="325" y="150" fill="var(--dim)">從側面看，切面倒向別處</text><text x="462" y="128" fill="var(--dim)">正面看，留在同一切面</text>
  </g>
</svg>
<figcaption>Tilt 是從探頭側面看（切面只剩一條線），Rock 是從探頭正面看（看得到整個扇面）。</figcaption>
</figure>
<ul>
  <li><b>Slide 滑動</b>：探頭在皮膚上移到新的位置。<span class="set">本頁設定</span>：數字是沿皮膚走的弧長（mm），每個方向最多 60 mm；胸骨旁沿前胸壁走，心尖沿左側胸壁走，走到胸壁以外就停。</li>
  <li><b>Rotate 旋轉</b>：位置不動，把 marker 轉到新的方向。<span class="set">本頁設定</span>：正值是順時針（從探頭尾端往病人看）。</li>
  <li><b>Tilt 傾斜</b>：位置不動，探頭面傾向另一邊，看到同一條軸上的其他切面。</li>
  <li><b>Rock 搖擺</b>：留在同一個切面裡，朝 marker 或遠離 marker 擺動，用來把構造移到畫面中央，或把視野往一側延伸。</li>
</ul>
<p>
  <button class="demo" data-demo="a4ct">▶ 片上看：心尖四腔 Tilt +6°，出現主動脈瓣與升主動脈（五腔）</button>
  <button class="demo" data-demo="plaxtn">▶ 片上看：胸骨旁長軸 Tilt −20°，出現肺動脈</button>
  <button class="demo" data-demo="plaxtp">▶ 片上看：胸骨旁長軸 Tilt +20°，出現右心房</button>
  <button class="demo" data-demo="plaxrock">▶ 片上看：胸骨旁長軸 Rock，切面不變</button>
</p>
<details><summary>指引裡另外兩個動作（本頁沒做）</summary>
<p><b>Angle</b>：位置不動，把波束導向想看的構造。<b>Sweep</b>：一邊移動探頭一邊錄一段較長的影片。指引把 Rock 和 Angle 歸為最佳化影像用的較小動作。</p></details>`,
    demos: {
      a4ct: { win: 'a4c', set: { tilt: 6 }, mode: 'tilt', msg: '心尖四腔 Tilt +6°：出現主動脈瓣與升主動脈（心尖五腔），三尖瓣離開畫面，二尖瓣還在。拉 Tilt 滑桿回 0 對照。' },
      plaxtn: { win: 'plax', set: { tilt: -20 }, mode: 'tilt', msg: '胸骨旁長軸 Tilt −20°：切面倒向另一邊，出現肺動脈。拉 Tilt 滑桿回 0 對照。' },
      plaxtp: { win: 'plax', set: { tilt: 20 }, mode: 'tilt', msg: '胸骨旁長軸 Tilt +20°：出現右心房。拉 Tilt 滑桿回 0 對照。' },
      plaxrock: { win: 'plax', set: { rock: 12 }, mode: 'rock', msg: 'Rock 12°：切到的還是同一個切面，構造在畫面裡往一側移。拉 Rock 滑桿來回看。' }
    }
  },
  {
    id: 'windows', title: '聲窗',
    html: `
<p>聲窗是探頭放在身體上、超音波進得去的位置。ASE 2019 指引的經胸檢查用四個聲窗：胸骨旁、心尖、劍突下、胸骨上窩，本頁四個都做了（左欄四顆聲窗鈕）。</p>
<figure>
<svg viewBox="0 0 520 230" role="img" aria-label="前胸四個聲窗的位置">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M150 226V96q0-34 40-44l42-12q28 10 56 0l42 12q40 10 40 44v130" stroke="var(--dim)"/>
    <path d="M250 52h20l4 22v74l-14 22-14-22V74z"/>
    <g stroke="var(--dim)"><path d="M246 84q-40 0-70 22M246 104q-42 2-72 26M246 124q-40 4-70 30M247 144q-34 8-62 36"/><path d="M274 84q40 0 70 22M274 104q42 2 72 26M274 124q40 4 70 30M273 144q34 8 62 36"/></g>
    <path d="M267 40l70-18M296 110l72-26M338 162l40 6M267 187l72 20" stroke="var(--dim)" stroke-width="1"/>
  </g>
  <circle cx="260" cy="42" r="7" fill="var(--acc)"/><circle cx="290" cy="112" r="7" fill="var(--acc)"/><circle cx="332" cy="160" r="7" fill="var(--acc)"/><circle cx="260" cy="184" r="7" fill="var(--acc)"/>
  <g font-size="12" fill="currentColor">
    <text x="342" y="24" fill="var(--acc)">胸骨上窩</text><text x="372" y="86" fill="var(--acc)">胸骨旁</text><text x="382" y="173" fill="var(--acc)">心尖</text><text x="344" y="212" fill="var(--acc)">劍突下</text>
    <text x="96" y="130" fill="var(--dim)">病人右</text><text x="430" y="130" fill="var(--dim)">病人左</text>
  </g>
</svg>
<figcaption>從正面看病人。四個實心圓是四個聲窗的位置。</figcaption>
</figure>
<ul>
  <li><b>胸骨旁</b>：胸骨左側第 3 或第 4 肋間，病人左側臥。</li>
  <li><b>心尖</b>：摸得到心尖搏動的地方，起手先找第 5 肋間，病人左側臥。</li>
  <li><b>劍突下</b>：肋骨下緣交會處（劍突）的上腹部，病人仰臥、腹部放鬆，膝蓋彎起來有幫助；marker 朝病人左側（約 3 點鐘），波束朝左肩。隔著肝看心臟，深度要比胸骨旁深。</li>
  <li><b>胸骨上窩</b>：胸骨柄上方的凹陷，病人仰臥、肩膀下墊枕頭讓頭後仰、臉轉向左；marker 從 12 點鐘順時針轉向左肩（約 1 點鐘），波束朝腳側。</li>
</ul>
<p><span class="set">本頁設定</span>：四個聲窗的起點是程式在這個模型上算出來的。胸骨旁與心尖的條件是波束到心臟的路上沒有肺、沒有骨頭，結果：胸骨旁在 <b data-fill="plax"></b>；心尖在 <b data-fill="a4c"></b>。劍突下在上腹部中線、劍突下方；胸骨上窩在胸骨柄上方的凹陷，探頭往後壓入 20 mm（不壓的話半個扇形被胸骨柄擋住），Slide 每個方向最多 20 mm。深度預設：胸骨旁、心尖 16 cm，劍突下 20 cm，胸骨上窩 12 cm。</p>
<p><span class="set">本頁設定</span>：這個模型的心臟固定在左側臥的位置，劍突下、胸骨上窩沒有另外擺成仰臥；模型沒有橫膈。</p>
<p><span class="set">本頁設定</span>：模型是仰臥、手臂垂在身側掃描的人體，心臟的擺位、前胸壁變薄、肺讓出心臟前方（含胸骨旁的心臟切跡），都是為了讓聲窗打得進去而調整的，不是文獻數值；左側胸壁的皮膚改成左手舉起的樣子，心尖的探頭才能往病人左走；畫面上的深度只代表這個模型。</p>
<p>
  <button class="demo" data-demo="plax0">▶ 片上看：胸骨旁聲窗的起點</button>
  <button class="demo" data-demo="a4c0">▶ 片上看：心尖聲窗的起點</button>
  <button class="demo" data-demo="sc0">▶ 片上看：劍突下聲窗的起點</button>
  <button class="demo" data-demo="ssn0">▶ 片上看：胸骨上窩聲窗的起點</button>
</p>`,
    demos: {
      plax0: { win: 'plax', msg: '胸骨旁聲窗起點。3D 上按「骨骼」可以拿掉胸骨和肋骨，看探頭落在哪個肋間。' },
      a4c0: { win: 'a4c', msg: '心尖聲窗起點。3D 上按「骨骼」可以拿掉胸骨和肋骨，看探頭落在哪個肋間。' },
      sc0: { win: 'sc', msg: '劍突下聲窗起點：探頭在上腹部中線，波束朝左肩，隔著肝看四個腔。' },
      ssn0: { win: 'ssn', msg: '胸骨上窩聲窗起點：探頭在胸骨柄上方的凹陷，波束朝腳側，看主動脈弓。' }
    }
  },
  {
    id: 'views', title: '標準切面',
    html: `
<p>ASE 2019 指引把經胸檢查的切面依聲窗排好順序。本頁做了 17 個：胸骨旁 8 個、心尖 6 個、劍突下 2 個、胸骨上窩 1 個；左欄「標準切面」一按就到，旁邊列出該看到的構造，目前畫面有的打 ✓。</p>
<h3>胸骨旁：從長軸出發</h3>
<ul>
  <li><b>胸骨旁長軸</b>：胸骨左緣第 3–4 肋間，marker 朝病人右肩（約 9–10 點鐘）。</li>
  <li><b>右心室流入</b>：從長軸把探頭面往病人右髖傾斜，看到右心房、三尖瓣、右心室。</li>
  <li><b>右心室流出</b>：從長軸往前傾斜、稍微順時針轉，看到右心室流出道、肺動脈瓣、肺動脈。</li>
</ul>
<p><button class="demo" data-demo="v-plax">▶ 片上看：胸骨旁長軸</button> <button class="demo" data-demo="v-rvin">▶ 片上看：右心室流入</button> <button class="demo" data-demo="v-rvout">▶ 片上看：右心室流出</button></p>
<h3>胸骨旁短軸：轉 90°，再上下傾斜</h3>
<p>從長軸順時針轉約 90°，marker 朝病人左肩。往頭側傾斜是大血管層、主動脈瓣層（舒張期看得到三個瓣葉的閉合線，呈 Y 形；本頁的閉合線是示意）；往腳側依序是二尖瓣層、乳頭肌層、心尖層。心尖層（左心室心尖三分之一）可能要傾斜，或往下滑一到兩個肋間並往外側；右心室通常已經不在畫面裡。</p>
<p><button class="demo" data-demo="v-psax-gv">▶ 片上看：短軸・大血管層</button> <button class="demo" data-demo="v-psax-av">▶ 片上看：短軸・主動脈瓣層</button> <button class="demo" data-demo="v-psax-mv">▶ 片上看：短軸・二尖瓣層</button> <button class="demo" data-demo="v-psax-pap">▶ 片上看：短軸・乳頭肌層</button> <button class="demo" data-demo="v-psax-apex">▶ 片上看：短軸・心尖層</button></p>
<h3>心尖：從四腔出發</h3>
<ul>
  <li><b>心尖四腔</b>：心尖搏動處，marker 朝床面（約 4–5 點鐘），調到四個腔都看得到。</li>
  <li><b>右心室為主的四腔</b>：從四腔稍微逆時針轉、探頭留在心尖，讓右心室的面積最大；右心室的徑線與面積在這個切面量。</li>
  <li><b>冠狀竇切面</b>：從四腔往後傾斜，冠狀竇呈管狀，出現在原本二尖瓣的位置（左心室與左心房之間），終點在三尖瓣中隔瓣葉與右心房交界附近。</li>
  <li><b>心尖五腔</b>：從四腔往前傾斜，到左心室流出道、主動脈瓣、近端升主動脈出現。</li>
  <li><b>心尖兩腔</b>：從四腔逆時針轉約 60°，右心離開畫面，只剩左心室、二尖瓣、左心房。</li>
  <li><b>心尖三腔（心尖長軸）</b>：從兩腔再逆時針轉約 60°，出現左心室流出道和主動脈瓣。</li>
</ul>
<p><button class="demo" data-demo="v-a4c">▶ 片上看：心尖四腔</button> <button class="demo" data-demo="v-a4c-rv">▶ 片上看：右心室為主的四腔</button> <button class="demo" data-demo="v-a4c-cs">▶ 片上看：冠狀竇切面</button> <button class="demo" data-demo="v-a5c">▶ 片上看：心尖五腔</button> <button class="demo" data-demo="v-a2c">▶ 片上看：心尖兩腔</button> <button class="demo" data-demo="v-a3c">▶ 片上看：心尖三腔</button></p>
<h3>劍突下：隔著肝看</h3>
<ul>
  <li><b>劍突下四腔</b>：探頭在劍突下方的上腹部，marker 朝病人左側（約 3 點鐘），波束朝左肩。波束和心房中隔、心室中隔垂直，適合看兩個中隔和右心室壁厚度。</li>
  <li><b>劍突下・下腔靜脈長軸</b>：從四腔逆時針轉約 90°，探頭朝肝的方向，下腔靜脈以長軸走幾公分後進入右心房。下腔靜脈的直徑和隨呼吸的變化在這個切面看。</li>
</ul>
<p><button class="demo" data-demo="v-sc4c">▶ 片上看：劍突下四腔</button> <button class="demo" data-demo="v-scivc">▶ 片上看：劍突下・下腔靜脈長軸</button></p>
<h3>胸骨上窩：主動脈弓長軸</h3>
<p>marker 從 12 點鐘順時針轉向左肩（約 1 點鐘），掃描面朝右乳頭與左肩胛骨下角的連線。看到升主動脈、主動脈弓、降主動脈連成拱形，弓的上緣依序是頭臂動脈、左頸總動脈、左鎖骨下動脈的開口；弓的下方是右肺動脈的橫切面。</p>
<p><button class="demo" data-demo="v-ssn">▶ 片上看：胸骨上窩・主動脈弓</button></p>
<p><span class="set">本頁設定</span>：每個切面的 Rotate、Tilt 角度是在這個模型上調出來的，寫在左欄的切面卡上。心尖兩腔、三腔在這個模型要逆時針轉 120°、145°，比指引的約 60°、120° 多；心尖起點的 marker 約 3.4 點鐘。短軸的大血管層與主動脈瓣層在這個模型只差 Rotate 5°。冠狀竇是本頁刻出來的示意，模型原本沒有。</p>
<details><summary>這個模型做不到的地方</summary>
<ul><li>短軸・心尖層：往腳側傾斜到 −35° 起就被肋骨擋住，改成往下滑一個肋間並往外側；畫面裡還留一小塊右心室。</li><li>胸骨上窩：升主動脈遠端被胸骨柄擋住；三條分支只切得到頭臂動脈，左頸總動脈、左鎖骨下動脈離掃描面 11 mm 以上。</li><li>劍突下：模型沒有肝靜脈、沒有橫膈，下腔靜脈不隨呼吸變化；劍突下短軸、肝靜脈切面沒有做。</li><li>胸骨上窩的其他切面（ASE 附錄）沒有做。</li></ul></details>`,
    demos: {
      'v-plax': { view: 'plax', msg: '胸骨旁長軸：左欄切面卡列出該看到的構造。' },
      'v-rvin': { view: 'rvin', msg: '右心室流入：左欄切面卡列出該看到的構造。' },
      'v-rvout': { view: 'rvout', msg: '右心室流出：左欄切面卡列出該看到的構造。' },
      'v-psax-gv': { view: 'psax-gv', msg: '短軸・大血管層：左欄切面卡列出該看到的構造。' },
      'v-psax-av': { view: 'psax-av', msg: '短軸・主動脈瓣層：左欄切面卡列出該看到的構造。' },
      'v-psax-mv': { view: 'psax-mv', msg: '短軸・二尖瓣層：左欄切面卡列出該看到的構造。' },
      'v-psax-pap': { view: 'psax-pap', msg: '短軸・乳頭肌層：左欄切面卡列出該看到的構造。' },
      'v-psax-apex': { view: 'psax-apex', msg: '短軸・心尖層：這個模型要往下滑一個肋間並往外側。' },
      'v-a4c-rv': { view: 'a4c-rv', msg: '右心室為主的四腔：左欄切面卡列出該看到的構造。' },
      'v-a4c-cs': { view: 'a4c-cs', msg: '冠狀竇切面：冠狀竇是本頁刻出來的示意。' },
      'v-sc4c': { view: 'sc4c', msg: '劍突下四腔：近場是肝，四個腔在後面。' },
      'v-scivc': { view: 'scivc', msg: '劍突下・下腔靜脈長軸：下腔靜脈穿過肝，進入右心房。' },
      'v-ssn': { view: 'ssn', msg: '胸骨上窩・主動脈弓：拱形的主動脈弓，下方是右肺動脈的橫切面。' },
      'v-a4c': { view: 'a4c', msg: '心尖四腔：左欄切面卡列出該看到的構造。' },
      'v-a5c': { view: 'a5c', msg: '心尖五腔：左欄切面卡列出該看到的構造。' },
      'v-a2c': { view: 'a2c', msg: '心尖兩腔：左欄切面卡列出該看到的構造。' },
      'v-a3c': { view: 'a3c', msg: '心尖三腔：左欄切面卡列出該看到的構造。' }
    }
  },
  {
    id: 'image', title: '畫面方位',
    html: `
<p>超音波畫面是一個扇形：頂端是探頭貼著皮膚的地方（近場），越往下離探頭越遠。右側的刻度是深度（cm）。</p>
<figure>
<svg viewBox="0 0 520 220" role="img" aria-label="心尖四腔切面的畫面配置">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M260 16L120 176A220 220 0 0 0 400 176Z"/>
    <path d="M260 44V196M196 132h128" stroke="var(--dim)" stroke-dasharray="4 4"/>
    <path d="M452 16v184M452 16h8M452 62h8M452 108h8M452 154h8M452 200h8" stroke="var(--dim)"/>
  </g>
  <circle cx="336" cy="16" r="6" fill="var(--acc)"/>
  <g font-size="12" fill="currentColor" text-anchor="middle">
    <text x="260" y="38">心尖</text><text x="300" y="104">左心室</text><text x="220" y="104">右心室</text><text x="300" y="166">左心房</text><text x="220" y="166">右心房</text>
    <text x="356" y="38" fill="var(--acc)" text-anchor="start">marker 側</text>
    <text x="70" y="24" fill="var(--dim)">近場</text><text x="70" y="200" fill="var(--dim)">遠場</text><text x="484" y="112" fill="var(--dim)">深度 cm</text>
  </g>
</svg>
<figcaption>心尖四腔：心尖在頂端中央，心室在上、心房在下。</figcaption>
</figure>
<ul>
  <li><b>心尖四腔</b>：左心室心尖在扇面頂端中央；心臟左側的構造在畫面右邊，右側在左邊；右心室呈三角形，面積比左心室小得多。</li>
  <li><b>胸骨旁長軸</b>：marker 側是頭側，所以主動脈根部在畫面右邊。本頁模型的近場由上往下依序是右心室、心室中隔、左心室。</li>
</ul>
<h3>畫面上的其他東西</h3>
<ul>
  <li><b>構造名稱</b>：按 <kbd>N</kbd> 或畫面上方的「名稱」鈕開關，預設開。被肋骨或肺擋住的地方不標。</li>
  <li><b>肋骨聲影、肺遮蔽</b>：<span class="set">本頁設定</span>，用模型的骨頭和肺算出來的示意，不是真實的聲學模擬。</li>
  <li><b>主動脈瓣、心包</b>：模型原本沒有，是本頁自建的示意構造（<span class="set">本頁設定</span>）；主動脈瓣是一片薄膜，開合是薄膜繞瓣環轉開的示意；關閉時另畫三條閉合線（短軸呈 Y 形），也是示意。</li>
  <li>整個畫面是用解剖模型合成的示意影像。心臟跳動（60 bpm）、各時相時間與收縮幅度都是<span class="set">本頁設定</span>的示意；二尖瓣、三尖瓣是程序化的示意瓣葉。下方的示意心電圖可暫停、逐格、慢放。</li>
</ul>
<p>
  <button class="demo" data-demo="shadow">▶ 片上看：探頭滑到肋骨上，出現聲影</button>
  <button class="demo" data-demo="a4c0">▶ 片上看：心尖四腔的畫面配置</button>
</p>`,
    demos: {
      shadow: { win: 'plax', set: { sz: 14 }, mode: 'slide', msg: '探頭往頭側滑 14 mm，壓在肋骨上：肋骨後面出現一條暗帶。把「肋骨聲影」關掉對照，或把 Slide 拉回 0。' },
      a4c0: { win: 'a4c', msg: '心尖四腔起點：心尖在頂端，左心室在畫面右邊，心房在下方。' }
    }
  },
  {
    id: 'mmode', title: 'M-mode',
    html: `
<p>M-mode 只取一條波束：橫軸是時間，縱軸是深度，畫出這條線上的構造怎麼隨時間移動。ASE 2019 指引寫它主要的價值是時間解析度高，適合看時間事件。</p>
<figure>
<svg viewBox="0 0 520 196" role="img" aria-label="左邊是超音波扇形與游標線，右邊是這條線隨時間展開的 M-mode 掃描圖與心電圖">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M90 18L22 150A150 150 0 0 0 158 150Z"/>
    <path d="M52 92q30 -14 62 2" opacity=".6"/><path d="M44 132q40 -16 86 4" opacity=".6"/>
    <rect x="200" y="18" width="300" height="136"/>
    <path d="M200 30H500M200 44H500" opacity=".5"/>
    <path d="M200 60H500"/><path d="M200 82C230 82 240 90 257 90C275 90 285 82 305 82L350 82L350 82C380 82 390 90 407 90C425 90 435 82 455 82L500 82"/><path d="M200 124C230 124 240 110 257 110C275 110 285 124 305 124L350 124L350 124C380 124 390 110 407 110C425 110 435 124 455 124L500 124"/><path d="M200 138C230 138 240 134 257 134C275 134 285 138 305 138L350 138L350 138C380 138 390 134 407 134C425 134 435 138 455 138L500 138"/>
    <path d="M200 178L202 178L205 166L208 181L211 178L240 178Q252 170 264 178L328 178Q334 174 340 178L350 178L352 178L355 166L358 181L361 178L390 178Q402 170 414 178L478 178Q484 174 490 178L500 178" stroke-width="1.2"/>
  </g>
  <path d="M90 18L74 160" fill="none" stroke="var(--gold)" stroke-width="2" stroke-dasharray="6 4"/>
  <g fill="none" stroke="var(--dim)" stroke-dasharray="3 3"><path d="M200 18V186M257 18V186M350 18V186M407 18V186"/></g>
  <path d="M166 86h24m-7 -5l7 5l-7 5" fill="none" stroke="var(--dim)" stroke-width="1.5"/>
  <g font-size="12" fill="currentColor">
    <text x="96" y="176" fill="var(--gold)" text-anchor="middle">游標線</text>
    <text x="506" y="72" font-size="11">中隔</text><text x="506" y="104" font-size="11">腔</text><text x="506" y="138" font-size="11">後壁</text>
    <text x="203" y="194" fill="var(--dim)" font-size="11">ED</text><text x="260" y="194" fill="var(--dim)" font-size="11">ES</text><text x="353" y="194" fill="var(--dim)" font-size="11">ED</text><text x="410" y="194" fill="var(--dim)" font-size="11">ES</text>
    <text x="496" y="194" fill="var(--dim)" font-size="11" text-anchor="end">時間 →</text><text x="194" y="30" fill="var(--dim)" font-size="11" text-anchor="end">淺</text><text x="194" y="152" fill="var(--dim)" font-size="11" text-anchor="end">深</text>
  </g>
</svg>
<figcaption>游標線上的構造隨時間展開：收縮期中隔與後壁增厚、互相靠近。ED 舒張末期、ES 收縮末期。</figcaption>
</figure>
<ul>
  <li><b>掃描速度</b>：快（100–200 mm/s）適合量時間；慢的一次看很多拍。本頁固定顯示兩拍（<span class="set">本頁設定</span>）。</li>
  <li><b>游標線要垂直</b>：線性量測如果斜著穿過構造，會量得偏大；游標線要垂直於要量的壁與腔。M-mode 的游標線固定從探頭出發，要垂直只能移動探頭。</li>
  <li><b>定量</b>：ASE 2019 不建議例行用 M-mode 的線性量測做定量；左心室容積與 EF 建議用 3D，沒有 3D 時用 2D 雙平面圓盤法。指引仍建議在胸骨旁長軸錄二尖瓣與左心室的 M-mode。</li>
</ul>
<h3>四個位置</h3>
<ul>
  <li><b>主動脈根部與左心房</b>（胸骨旁長軸）：游標線垂直主動脈根部與左心房，放在主動脈竇層。主動脈在舒張末期量，左心房前後徑在收縮末期量，都是 leading edge 到 leading edge。</li>
  <li><b>二尖瓣</b>（胸骨旁長軸）：游標線過二尖瓣瓣尖。前葉在舒張期往中隔打開兩次：快速充填、心房收縮，本頁標成 E、A（<span class="set">本頁設定</span>，示意）。</li>
  <li><b>左心室</b>（胸骨旁長軸）：游標線在二尖瓣瓣尖正下方、垂直左心室長軸。舒張末期（二尖瓣關閉後第一格，看不到二尖瓣時用心電圖 R 波峰）量心室中隔厚度、左心室內徑、後壁厚度，同一層一起量，避開腱索、乳頭肌和右心室小樑；收縮末期內徑量腔最小的那一格。</li>
  <li><b>TAPSE</b>（心尖四腔）：游標線沿右心室游離壁、對準外側三尖瓣環，盡量平行瓣環的運動方向；量瓣環從舒張末期到收縮末期往心尖移動的距離。</li>
</ul>
<h3>本頁的 M-mode</h3>
<ul>
  <li>按超音波畫面上的「M-mode」鈕或 <kbd>M</kbd> 打開。在超音波畫面上按住拖曳就能轉游標線；四顆預設位置鈕會先回到標準切面，再把游標線對過去。</li>
  <li>掃描圖和示意心電圖畫在同一張、共用時間軸；點或拖掃描圖就跳到那個時間。右邊標出游標線由淺到深穿過的構造。</li>
  <li>量測值由程式依游標線穿過的構造自動量，是本模型的幾何量，不是臨床量測，本頁不列正常值。游標線斜了，量測值下方會顯示偏離垂直幾度、偏大多少。</li>
  <li><span class="set">本頁設定</span>：舒張末期取 QRS 起點；FS＝(LVIDd−LVIDs)/LVIDd，EF 用 Teichholz 公式；用模型的構造邊界近似 leading edge；TAPSE 量的是三尖瓣環旁的房室交界（這個模型的心尖四腔掃描面沒有切到瓣環本身）。</li>
</ul>
<p>
  <button class="demo" data-demo="mm-lv">▶ 片上看：左心室的 M-mode</button>
  <button class="demo" data-demo="mm-mv">▶ 片上看：二尖瓣的 M-mode</button>
  <button class="demo" data-demo="mm-ao">▶ 片上看：主動脈根部與左心房</button>
  <button class="demo" data-demo="mm-tapse">▶ 片上看：TAPSE</button>
</p>`,
    demos: {
      'mm-lv': { mm: 'lv', msg: 'M-mode 左心室層：由淺到深是右心室、心室中隔、左心室、後壁；收縮期中隔與後壁增厚、互相靠近。' },
      'mm-mv': { mm: 'mv', msg: 'M-mode 二尖瓣層：前葉在舒張期往中隔打開兩次（E、A），收縮期前後葉合在一起。' },
      'mm-ao': { mm: 'ao', msg: 'M-mode 主動脈根部層：由淺到深是右心室、主動脈根部、左心房；主動脈在舒張末期量，左心房在收縮末期量。' },
      'mm-tapse': { mm: 'tapse', msg: 'TAPSE：心尖四腔，游標線沿右心室游離壁；房室交界在收縮期往心尖移動。' }
    }
  },
  {
    id: 'doppler', title: 'Doppler',
    html: `
<p>Doppler 用回音的頻移算血流的速度與方向。常用三種：彩色（看血流的方向與範圍）、PW 脈衝波（量某一個深度的流速）、CW 連續波（量一整條線上的最高流速）。本頁的流場與頻譜都是示意（<span class="set">本頁設定</span>），不是臨床量測，也不列正常值。</p>
<figure>
<svg viewBox="0 0 520 196" role="img" aria-label="左邊是超音波扇形、色框與取樣點，右邊是頻譜圖：朝向探頭的血流畫在基線上方">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M90 18L22 150A150 150 0 0 0 158 150Z"/>
    <rect x="200" y="18" width="300" height="136"/>
    <path d="M200 104H500"/>
    <path d="M200 178L202 178L205 166L208 181L211 178L240 178Q252 170 264 178L328 178Q334 174 340 178L350 178L352 178L355 166L358 181L361 178L390 178Q402 170 414 178L478 178Q484 174 490 178L500 178" stroke-width="1.2"/>
  </g>
  <path d="M80 62L104 62L116 122A106 106 0 0 1 68 122Z" fill="none" stroke="var(--dim)" stroke-width="1.5" stroke-dasharray="4 3"/>
  <path d="M90 18L95 150" fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="6 4"/>
  <path d="M85 88h14M86 97h14" fill="none" stroke="var(--acc)" stroke-width="2.5"/>
  <g fill="currentColor" opacity=".5"><path d="M262 104Q277 28 300 104Z"/><path d="M316 104Q332 50 348 104Z"/><path d="M412 104Q427 28 450 104Z"/><path d="M466 104Q482 50 498 104Z"/></g>
  <g fill="none" stroke="var(--dim)" stroke-dasharray="3 3"><path d="M200 18V186M257 18V186M350 18V186M407 18V186"/></g>
  <path d="M166 86h24m-7 -5l7 5l-7 5" fill="none" stroke="var(--dim)" stroke-width="1.5"/>
  <g font-size="12" fill="currentColor">
    <text x="40" y="176" fill="var(--dim)" text-anchor="middle">色框</text><text x="118" y="176" fill="var(--acc)" text-anchor="middle">取樣點</text>
    <text x="281" y="42" text-anchor="middle">E</text><text x="332" y="62" text-anchor="middle">A</text>
    <text x="194" y="60" fill="var(--dim)" font-size="11" text-anchor="end">＋</text><text x="194" y="108" fill="var(--dim)" font-size="11" text-anchor="end">基線</text><text x="194" y="140" fill="var(--dim)" font-size="11" text-anchor="end">−</text>
    <text x="203" y="194" fill="var(--dim)" font-size="11">ED</text><text x="260" y="194" fill="var(--dim)" font-size="11">ES</text><text x="353" y="194" fill="var(--dim)" font-size="11">ED</text><text x="410" y="194" fill="var(--dim)" font-size="11">ES</text>
    <text x="496" y="194" fill="var(--dim)" font-size="11" text-anchor="end">時間 →</text>
  </g>
</svg>
<figcaption>二尖瓣流入的 PW 頻譜（心尖四腔）：血流朝向探頭，畫在基線上方；舒張期有 E、A 兩個波。</figcaption>
</figure>
<ul>
  <li><b>入射角</b>：波束和血流平行時量到的流速最大，偏離時依夾角的 cosine 減少；夾 20° 只少 6%。先用彩色 Doppler 找到血流方向，再把游標線對過去。ASE 2019 不建議在心臟超音波用角度校正。</li>
  <li><b>方向</b>：朝向探頭的血流畫在基線上方、彩色顯示紅色；遠離探頭的畫在基線下方、彩色顯示藍色。紅藍說的是相對探頭的方向，不是動脈、靜脈。</li>
  <li><b>混疊</b>：PW 量得到的流速有上限。頻移超過 PRF 的一半（Nyquist 上限）時，頻譜會折返到基線另一側；基線可以上下移，流速太高就改用 CW。</li>
  <li><b>CW</b>：連續發射與接收，沒有 Nyquist 上限，用來量高流速；限制是分不出速度來自這條線上的哪個深度。</li>
  <li><b>彩色的速度刻度</b>：通常設在 50–70 cm/s。</li>
</ul>
<h3>五個取樣位置</h3>
<ul>
  <li><b>二尖瓣流入</b>（心尖四腔，PW）：1–3 mm 的取樣容積放在打開的二尖瓣葉尖；記錄 E（舒張早期）與 A（心房收縮）的峰值流速和 deceleration time。</li>
  <li><b>左心室流出道</b>（心尖五腔或心尖長軸，PW）：取樣容積放在流出道中央、主動脈瓣近端約 5 mm；量峰值流速並描出 VTI。</li>
  <li><b>主動脈瓣</b>（心尖五腔，CW）：量完左心室流出道之後，用 CW 量主動脈流速。</li>
  <li><b>三尖瓣逆流</b>（CW）：有逆流時用 CW 取最高逆流流速，用來評估右心室收縮壓；多個切面都取，報告訊號好、流速最高的那個。</li>
  <li><b>右心室流出道</b>（胸骨旁長軸或短軸，PW）：4–5 mm 的取樣容積放在流出道中央、肺動脈瓣近端 5–10 mm；正常波形朝下、在收縮期。</li>
</ul>
<h3>本頁的 Doppler</h3>
<ul>
  <li>超音波畫面上有「彩色」<kbd>C</kbd>、「PW」<kbd>P</kbd>、「CW」<kbd>W</kbd> 三顆鈕。彩色疊在超音波畫面上，可以和 M-mode 或頻譜同時開；PW、CW 的頻譜圖畫在 M-mode 那一格，和 M-mode 互斥。</li>
  <li>在超音波畫面上按住拖曳就能移動取樣點：PW 的取樣容積、CW 游標線經過的點、色框的中心是同一個點。M-mode 開著時，拖曳是轉 M-mode 的游標線。</li>
  <li>五顆預設位置鈕會先回到該用的標準切面，再把取樣點放過去。「基線」「色階」「色框」各有三段。</li>
  <li>讀數由程式從頻譜自動讀；下方另外顯示波束和血流的夾角 θ 與 cos θ（模擬器才看得到），夾角超過 20° 時提示量到的只有實際流速的幾成。</li>
  <li><span class="set">本頁設定</span>：流場的方向、速度與時間曲線都是示意；模型放一道輕微的三尖瓣逆流當示意，逆流口偏心 6 mm；三尖瓣逆流的預設切面用右心室為主的四腔（這個模型的心尖四腔掃描面切不到三尖瓣口）；右心室流出道的預設取樣點放在肺動脈幹內、瓣的遠端（這個模型的胸骨旁切面對肺動脈瓣口幾乎垂直）；Nyquist 上限用 2.5 MHz、聲速 1540 m/s 算；不算壓差。</li>
</ul>
<p>
  <button class="demo" data-demo="dp-mv">▶ 片上看：二尖瓣流入（PW）</button>
  <button class="demo" data-demo="dp-lvot">▶ 片上看：左心室流出道（PW）</button>
  <button class="demo" data-demo="dp-av">▶ 片上看：主動脈瓣（CW）</button>
  <button class="demo" data-demo="dp-tr">▶ 片上看：三尖瓣逆流（CW）</button>
  <button class="demo" data-demo="dp-tra">▶ 片上看：三尖瓣逆流改用 PW，混疊</button>
  <button class="demo" data-demo="dp-rvot">▶ 片上看：肺動脈（PW）</button>
</p>`,
    demos: {
      'dp-mv': { dop: 'mv', msg: '二尖瓣流入：心尖四腔，取樣容積在二尖瓣葉尖；血流朝向探頭，舒張期有 E、A 兩個波（示意）。' },
      'dp-lvot': { dop: 'lvot', msg: '左心室流出道：心尖五腔，取樣容積在主動脈瓣近端；血流遠離探頭，收縮期一個朝下的波（示意）。' },
      'dp-av': { dop: 'av', msg: '主動脈瓣：同一個切面改用 CW，取到游標線上的最高流速，比左心室流出道的 PW 高（示意）。' },
      'dp-tr': { dop: 'tr', msg: '三尖瓣逆流：右心室為主的四腔，CW 游標線過逆流束；收縮期遠離探頭的高流速（示意）。' },
      'dp-tra': { dop: 'tr', spec: 'pw', msg: '同一個位置改用 PW：流速超過 Nyquist 上限，頻譜折返到基線另一側，峰值量不到（示意）。' },
      'dp-rvot': { dop: 'rvot', msg: '肺動脈：胸骨旁短軸大血管層，取樣容積在肺動脈幹內；血流遠離探頭，收縮期一個朝下的波（示意）。' }
    }
  },
  {
    id: 'tee', title: '經食道',
    html: `
<p>經食道超音波（TEE）把探頭放進食道，從心臟後面往前看。食道貼在左心房後面，所以左心房在近場，心室在遠場，和經胸的畫面上下相反。這一節的切面、做法與該看到的構造依 Reeves 2013（ASE 與 SCA 的基本圍術期經食道檢查共識，11 個切面）。</p>
<figure>
<svg viewBox="0 0 520 200" role="img" aria-label="從病人左側看：探頭在食道裡、心臟正後方，扇形朝前；左心房在近場，左心室在遠場">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M320 6V196M342 6V196"/>
    <ellipse cx="290" cy="88" rx="24" ry="28"/>
    <ellipse cx="216" cy="122" rx="54" ry="32" transform="rotate(-24 216 122)"/>
  </g>
  <path d="M331 6V84" fill="none" stroke="var(--acc)" stroke-width="5" stroke-linecap="round"/>
  <rect x="325" y="80" width="12" height="24" rx="3" fill="var(--acc)"/>
  <path d="M325 92L240 7A120 120 0 0 0 240 177Z" fill="none" stroke="var(--acc)" stroke-width="1.5" stroke-dasharray="6 4"/>
  <g font-size="12" fill="currentColor">
    <text x="290" y="92" text-anchor="middle">左心房</text>
    <text x="214" y="126" text-anchor="middle">左心室</text>
    <text x="352" y="60" fill="var(--acc)">探頭</text>
    <text x="352" y="150" fill="var(--dim)">食道</text>
    <text x="352" y="190" fill="var(--dim)">↓ 胃</text>
    <text x="60" y="24" fill="var(--dim)">← 前（胸骨）</text>
    <text x="420" y="24" fill="var(--dim)">後（脊椎）→</text>
    <text x="352" y="96" fill="var(--dim)" font-size="11">近場</text>
    <text x="130" y="96" fill="var(--dim)" font-size="11">遠場</text>
  </g>
</svg>
<figcaption>從病人左側看的示意：探頭在食道裡，扇形朝前。</figcaption>
</figure>
<h3>探頭的動作</h3>
<ul>
  <li><b>推進、後退</b>：探頭沿食道往下、往上。</li>
  <li><b>向左轉、向右轉</b>：整支探頭轉；向左轉是逆時針，向右轉是順時針。</li>
  <li><b>晶片角度</b>：探頭不動，晶片從 0° 轉到 180°；往大的角度轉叫往前轉，往小的角度轉叫轉回。</li>
  <li><b>前屈、後屈</b>：尖端往前彎、往後彎。</li>
  <li><b>側屈</b>：尖端往左、往右彎。<span class="set">本頁設定</span>：Reeves 2013 沒有說明這個動作，11 個切面也都用不到。</li>
</ul>
<h3>11 個切面（Reeves 2013）</h3>
<table>
  <tr><th>切面</th><th>晶片角度</th><th>怎麼到</th></tr>
  <tr><td>食道中段四腔</td><td>約 10–20°</td><td>推進到左心房正後方（約 30–35 cm）</td></tr>
  <tr><td>食道中段兩腔</td><td>80–100°</td><td>從四腔把角度往前轉到右心室消失</td></tr>
  <tr><td>食道中段長軸</td><td>120–160°</td><td>再往前轉到左心室流出道與主動脈瓣出現</td></tr>
  <tr><td>升主動脈長軸</td><td>未列</td><td>從食道中段長軸後退</td></tr>
  <tr><td>升主動脈短軸</td><td>20–40°</td><td>角度轉回 20–40°</td></tr>
  <tr><td>主動脈瓣短軸</td><td>未列</td><td>從升主動脈短軸推進</td></tr>
  <tr><td>右心室流入流出</td><td>60–90°</td><td>推進並向右轉把三尖瓣置中，角度往前轉到右心室流出道與肺動脈瓣出現</td></tr>
  <tr><td>雙腔靜脈</td><td>90–110°</td><td>角度再往前轉並向右轉</td></tr>
  <tr><td>經胃乳頭肌中段短軸</td><td>0°</td><td>從四腔推進入胃並前屈</td></tr>
  <tr><td>降主動脈短軸</td><td>0°</td><td>從四腔向左轉到降主動脈出現，深度調淺</td></tr>
  <tr><td>降主動脈長軸</td><td>約 90°</td><td>同一個位置，角度轉到約 90°</td></tr>
</table>
<p>經胃乳頭肌中段短軸同時看得到三條冠狀動脈的供應區，用來看左心室的容積、收縮與區域壁運動。</p>
<h3>本頁的經食道</h3>
<ul>
  <li>左欄第五顆聲窗鈕「經食道・食道中段」：探頭放進食道。3D 上骨架變半透明，看得到食道、探頭和扇形；四顆動作鈕換成進退・轉探頭、晶片角度、前屈・後屈、側屈。</li>
  <li>探頭動作區下方那一行寫探頭在食道上段、食道中段或胃內、距門齒約幾公分、畫面右邊是病人的哪一側。探頭沒有轉的時候，0° 的畫面右邊是病人左側，90° 的畫面右邊是頭側。</li>
  <li>左欄「經食道（Reeves 2013）」的 11 顆切面鈕：探頭走過去，深度一起換；切面卡列出做法和該看到的構造。</li>
  <li><span class="set">本頁設定</span>：模型沒有食道和胃，食道畫成示意管；路徑、距門齒的公分數、每個切面的探頭位置與角度都是在這個模型上找的。模型的心臟往左前擺（模擬左側臥），食道中段的切面要向左轉 15–78° 才對得到；經胃那一段沿著左心室下壁底下走，比實際深（約 48 cm），晶片角度用 15°。升主動脈長軸、主動脈瓣短軸的角度 Reeves 2013 沒有列，本頁用 110°、42°。</li>
  <li><span class="set">本頁設定</span>：左心耳、右心耳、主動脈瓣三個瓣尖各自的名稱，畫面上不另外標；上腔靜脈只在經食道標名。</li>
</ul>
<p>
  <button class="demo" data-demo="t-me4c">▶ 片上看：食道中段四腔</button>
  <button class="demo" data-demo="t-me2c">▶ 片上看：食道中段兩腔</button>
  <button class="demo" data-demo="t-melax">▶ 片上看：食道中段長軸</button>
  <button class="demo" data-demo="t-meavsax">▶ 片上看：主動脈瓣短軸</button>
  <button class="demo" data-demo="t-mebic">▶ 片上看：雙腔靜脈</button>
  <button class="demo" data-demo="t-tgsax">▶ 片上看：經胃乳頭肌中段短軸</button>
  <button class="demo" data-demo="t-dasax">▶ 片上看：降主動脈短軸</button>
</p>`,
    demos: {
      't-me4c': { view: 'me4c', msg: '食道中段四腔：左心房在畫面最上面（近場），心尖在下面；左欄切面卡列出該看到的構造。' },
      't-me2c': { view: 'me2c', msg: '食道中段兩腔：晶片角度 90°，右心室離開畫面，只剩左心房與左心室。' },
      't-melax': { view: 'melax', msg: '食道中段長軸：晶片角度 140°，左心室流出道、主動脈瓣與升主動脈近端出現。' },
      't-meavsax': { view: 'meavsax', msg: '主動脈瓣短軸：主動脈瓣在畫面中央，周圍是左心房、右心房與右心室流出道。' },
      't-mebic': { view: 'mebic', msg: '雙腔靜脈：左心房在上、右心房在下，中間是心房中隔；上腔靜脈與下腔靜脈各在一邊。' },
      't-tgsax': { view: 'tgsax', msg: '經胃乳頭肌中段短軸：探頭在胃內，波束朝頭側，左心室呈圓形，右心室在畫面左邊。' },
      't-dasax': { view: 'dasax', msg: '降主動脈短軸：探頭向左轉，降主動脈的圓形截面在近場；深度調淺到 6 cm。' }
    }
  }
];
