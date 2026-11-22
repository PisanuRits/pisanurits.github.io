/* พื้น — ขั้นที่ 1: วาดผังพื้น (แผ่นสี่เหลี่ยม ขอบ = ศูนย์กลางคาน) ลากต่อกัน + ดูดติด + ตัวตรวจผัง + ตั้งค่าขอบ + ย้อนกลับ
   ผังที่กำลังแก้อยู่ใน state.slab · แบบพื้นอยู่ใน project.slabTypes · หน่วยภายใน มม. */
(function (BCL) {
  const NS = 'http://www.w3.org/2000/svg';
  const E = (t, a, tx) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (tx != null) e.textContent = tx; return e; };
  const GRID = 50, SNAP_PX = 14, NEAR = 300;
  const KIND_T = { slab: 'พื้นหล่อในที่', cant: 'พื้นยื่น', sog: 'พื้นวางบนดิน' };

  BCL.defaultSlabTypes = () => ({
    S1: { kind: 'slab', col: '#d0ebff', stroke: '#1971c2', t: 120 },
    S2: { kind: 'slab', col: '#d3f9d8', stroke: '#2f9e44', t: 100 },
    S3: { kind: 'slab', col: '#fff3bf', stroke: '#e67700', t: 150 },
    SC: { kind: 'cant', col: '#ffe3e3', stroke: '#c92a2a', t: 120 },
    SG: { kind: 'sog',  col: '#e9ecef', stroke: '#495057', t: 100 },
  });
  BCL.defaultSlab = floor => ({ name: 'พื้น', floor: floor || 'ชั้น 1', panels: [], edges: {}, nextId: 1 });

  const edgeKey = s => `${s.o}:${Math.round(s.c)}:${Math.round(s.a)}:${Math.round(s.b)}`;

  /* ---------- วิเคราะห์ผัง ---------- */
  BCL.slabAnalyze = function (state) {
    const panels = state.slab.panels, T = state.project.slabTypes, eset = state.slab.edges || {};
    const kindOf = p => (T[p.t] || {}).kind || 'slab';
    const segs = [], gaps = [], mis = [], warns = [];
    const edgesOf = p => [
      { o: 'h', c: p.y, a: p.x, b: p.x + p.w, side: 'T' }, { o: 'h', c: p.y + p.h, a: p.x, b: p.x + p.w, side: 'B' },
      { o: 'v', c: p.x, a: p.y, b: p.y + p.h, side: 'L' }, { o: 'v', c: p.x + p.w, a: p.y, b: p.y + p.h, side: 'R' }];
    const opp = { T: 'B', B: 'T', L: 'R', R: 'L' };
    panels.forEach(p => edgesOf(p).forEach(e => {
      const shared = [];
      panels.forEach(q => { if (q === p) return; edgesOf(q).forEach(f => {
        if (f.o !== e.o || f.side !== opp[e.side]) return;
        const d = Math.abs(f.c - e.c), a = Math.max(e.a, f.a), b = Math.min(e.b, f.b);
        if (d < 0.5 && b - a > 0.5) shared.push([a, b, q]);
        const facing = (e.side === 'R' || e.side === 'B') ? f.c > e.c : f.c < e.c;
        if (d >= 0.5 && d <= NEAR && facing && b - a > 0.5 && p.id < q.id) gaps.push({ o: e.o, c1: e.c, c2: f.c, a, b, d: Math.round(d) });
      }); });
      shared.sort((u, v) => u[0] - v[0]);
      shared.forEach(([a, b, q]) => { if (e.side === 'R' || e.side === 'B') {
        const s = { o: e.o, c: e.c, a, b, p, q }, set = eset[edgeKey(s)] || {};
        const bothSog = kindOf(p) === 'sog' && kindOf(q) === 'sog';
        s.kind = bothSog ? (set.joint ? 'joint' : 'cont') : set.nobeam ? 'nobeam' : 'inner'; s.key = edgeKey(s); s.set = set; segs.push(s); } });
      let cur = e.a; const free = [];
      shared.forEach(([a, b]) => { if (a > cur + 0.5) free.push([cur, a]); cur = Math.max(cur, b); }); if (e.b > cur + 0.5) free.push([cur, e.b]);
      const k = kindOf(p);
      free.forEach(([a, b]) => { const s = { o: e.o, c: e.c, a, b, p, side: e.side }; s.key = edgeKey(s); s.set = eset[s.key] || {};
        s.kind = k === 'cant' ? 'free' : k === 'sog' ? 'sogedge' : 'edge'; segs.push(s); });
    }));
    for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) {
      const p = panels[i], q = panels[j];
      const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
      if (ox > 0.5 && oy > 0.5) warns.push({ type: 'overlap', p, q, x: Math.max(p.x, q.x), y: Math.max(p.y, q.y), w: ox, h: oy });
      const touchV = (Math.abs(p.x + p.w - q.x) < .5 || Math.abs(q.x + q.w - p.x) < .5) && oy > .5;
      const touchH = (Math.abs(p.y + p.h - q.y) < .5 || Math.abs(q.y + q.h - p.y) < .5) && ox > .5;
      if (touchH) { const yy = Math.abs(p.y + p.h - q.y) < .5 ? q.y : p.y; [p.x, p.x + p.w].forEach(a => [q.x, q.x + q.w].forEach(b => { const d = Math.abs(a - b); if (d > .5 && d <= NEAR) mis.push({ x: (a + b) / 2, y: yy, d: Math.round(d) }); })); }
      if (touchV) { const xx = Math.abs(p.x + p.w - q.x) < .5 ? q.x : p.x; [p.y, p.y + p.h].forEach(a => [q.y, q.y + q.h].forEach(b => { const d = Math.abs(a - b); if (d > .5 && d <= NEAR) mis.push({ x: xx, y: (a + b) / 2, d: Math.round(d) }); })); }
    }
    panels.filter(p => kindOf(p) === 'cant').forEach(p => { if (!segs.some(s => (s.kind === 'inner' || s.kind === 'nobeam') && (s.p === p || s.q === p))) warns.push({ type: 'cantfree', p }); });
    return { segs, gaps, mis, warns, errors: warns.length, cautions: gaps.length + mis.length };
  };

  /* ---------- หน้าวาดผัง ---------- */
  let resizeBound = false, lastView = null;
  BCL.renderSlab = function (root, state, hooks = {}) {
    const S = state.slab, T = state.project.slabTypes, u = BCL.units(state);
    const m = v => (v / 1000).toFixed(2);
    let view = lastView, sel = null, selEdge = null, curType = Object.keys(T)[0], guides = [], A = null;
    const hist = { undo: [], redo: [] };
    const snap = () => JSON.stringify({ panels: S.panels, edges: S.edges, nextId: S.nextId });
    const push = () => { hist.undo.push(snap()); if (hist.undo.length > 60) hist.undo.shift(); hist.redo = []; };
    const restore = (str) => { const o = JSON.parse(str); S.panels = o.panels; S.edges = o.edges; S.nextId = o.nextId; sel = null; selEdge = null; save(); draw(); };
    const save = () => { BCL.save(state); hooks.change && hooks.change(); };

    root.innerHTML = `
      <div class="beamhead">
        <label>ชั้น<select id="slFloor"></select></label>
        <label>ชื่อผังพื้น<input type="text" id="slName" value="${(S.name || '').replace(/"/g, '&quot;')}"></label>
        <span class="slab-stage">ขั้นที่ 1: วาดผัง — คิดเหล็ก / ส่งไป Bar Cut List จะเพิ่มในขั้นถัดไป</span>
        <span class="spacer"></span><span class="bh-id" id="slIdent"></span>
      </div>
      <div class="slab-bar" id="slBar"></div>
      <div class="slab-main">
        <div class="slab-cv" id="slCv"><svg id="slSv"></svg>
          <div class="slab-zoom"><button id="slZin" title="ขยาย">＋</button><button id="slZout" title="ย่อ">－</button><button id="slZfit" style="font-size:12px" title="พอดีจอ">พอดี</button></div>
          ${S.panels.length ? '' : '<div class="slab-empty" id="slEmpty">ผังว่าง — เลือกแบบพื้นด้านบน แล้วกด <b>+ วางแผ่น</b><br><small>ขอบแผ่น = ศูนย์กลางคาน · ลากแผ่นไปต่อกัน ระบบจะดูดติด ขอบ / มุม / กึ่งกลาง ให้</small></div>'}
        </div>
        <div class="slab-side" id="slSide"></div>
      </div>`;
    const sv = root.querySelector('#slSv');
    const W2S = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
    const S2W = (px, py) => [(px - view.ox) / view.s, (py - view.oy) / view.s];

    // ชั้น + ชื่อ
    const fl = state.project.floors || (state.project.floors = ['ชั้น 1']);
    const floorSel = () => { if (S.floor && !fl.includes(S.floor)) fl.push(S.floor);
      root.querySelector('#slFloor').innerHTML = fl.map(f => `<option ${f === S.floor ? 'selected' : ''}>${f.replace(/</g, '&lt;')}</option>`).join('') + '<option value="__add">+ เพิ่มชั้น…</option>';
      root.querySelector('#slIdent').textContent = [S.floor, S.name].filter(Boolean).join(' · '); };
    floorSel();
    root.querySelector('#slFloor').addEventListener('change', e => { let v = e.target.value;
      if (v === '__add') { v = (prompt('ชื่อชั้นใหม่ (เช่น ชั้น 3, ชั้นลอย, หลังคา)') || '').trim(); if (!v) { floorSel(); return; } if (!fl.includes(v)) fl.push(v); }
      S.floor = v; floorSel(); save(); });
    root.querySelector('#slName').addEventListener('input', e => { S.name = e.target.value || 'พื้น'; floorSel(); save(); });

    /* แถบเครื่องมือ */
    function bar() {
      const b = root.querySelector('#slBar');
      b.innerHTML = `<b class="lab">แบบพื้นสำหรับแผ่นใหม่:</b>${Object.entries(T).map(([k, t]) => `<button data-ty="${k}" class="${k === curType ? 'on' : ''}" title="${KIND_T[t.kind]} หนา ${t.t / 10} ซม."><span class="sw" style="background:${t.col};border-color:${t.stroke}"></span>${k}</button>`).join('')}
        <button id="slAdd" class="primary">+ วางแผ่น</button>
        <span class="sep"></span>
        <button id="slUndo" ${hist.undo.length ? '' : 'disabled'} title="ย้อนกลับ (Ctrl+Z)">↶ ย้อนกลับ</button>
        <button id="slRedo" ${hist.redo.length ? '' : 'disabled'} title="ทำซ้ำ (Ctrl+Y)">↷ ทำซ้ำ</button>
        <span class="spacer"></span>
        <button id="slDel" ${sel ? '' : 'disabled'}>ลบแผ่นที่เลือก</button>`;
      b.querySelectorAll('[data-ty]').forEach(x => x.onclick = () => { curType = x.dataset.ty; bar(); });   // เลือกแบบสำหรับแผ่นใหม่ (เปลี่ยนแบบของแผ่นที่เลือกได้ในแผงขวา)
      b.querySelector('#slAdd').onclick = addPanel;
      b.querySelector('#slUndo').onclick = () => { if (!hist.undo.length) return; hist.redo.push(snap()); restore(hist.undo.pop()); };
      b.querySelector('#slRedo').onclick = () => { if (!hist.redo.length) return; hist.undo.push(snap()); restore(hist.redo.pop()); };
      b.querySelector('#slDel').onclick = delSel;
    }
    function addPanel() {
      push();
      const ref = sel || S.panels.reduce((a, p) => !a || p.x + p.w > a.x + a.w ? p : a, null);
      const p = { id: S.nextId++, t: curType, x: ref ? ref.x + ref.w : 0, y: ref ? ref.y : 0, w: 4000, h: ref ? ref.h : 3000 };
      if (T[curType].kind === 'cant') p.h = 1200;
      S.panels.push(p); sel = p; selEdge = null; save();
      const em = root.querySelector('#slEmpty'); if (em) em.remove();
      const r = sv.getBoundingClientRect(), [px, py] = W2S(p.x + p.w, p.y + p.h), [qx, qy] = W2S(p.x, p.y);
      if (S.panels.length === 1 || px > r.width - 20 || py > r.height - 20 || qx < 0 || qy < 0) fit(); else draw();   // แผ่นใหม่ล้นจอ → ซูมพอดี
    }
    function delSel() { if (!sel) return; push(); S.panels = S.panels.filter(p => p !== sel); sel = null; save(); bar(); draw(); }

    /* วาด */
    function draw() {
      A = BCL.slabAnalyze(state); sv.innerHTML = '';
      const r = sv.getBoundingClientRect(); if (!view) { view = { s: 0.06, ox: 60, oy: 60 }; }
      lastView = view;
      const g = E('g', {}); sv.appendChild(g);
      const step = view.s * 1000 >= 40 ? 1000 : 5000, [x0, y0] = S2W(0, 0), [x1, y1] = S2W(r.width, r.height);
      for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { const [px] = W2S(x, 0); g.appendChild(E('line', { x1: px, y1: 0, x2: px, y2: r.height, stroke: '#eef0f3' })); }
      for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { const [, py] = W2S(0, y); g.appendChild(E('line', { x1: 0, y1: py, x2: r.width, y2: py, stroke: '#eef0f3' })); }
      S.panels.forEach(p => {
        const t = T[p.t] || T.S1, [px, py] = W2S(p.x, p.y), pw = p.w * view.s, ph = p.h * view.s, isSel = p === sel;
        const pg = E('g', { 'data-id': p.id, style: 'cursor:move' }); sv.appendChild(pg);
        pg.appendChild(E('rect', { x: px, y: py, width: pw, height: ph, fill: t.col, stroke: isSel ? '#1f6feb' : 'none', 'stroke-width': isSel ? 3 : 0 }));
        const ratio = Math.max(p.w, p.h) / Math.min(p.w, p.h), shortDir = p.w <= p.h ? 'X' : 'Y';
        const sub = t.kind === 'cant' ? 'พื้นยื่น' : t.kind === 'sog' ? 'วางบนดิน' : `${ratio > 2 ? 'ทางเดียว' : 'สองทาง'} · ด้านสั้น ${shortDir}`;
        const fs = Math.max(10, Math.min(18, Math.min(pw, ph) / 6));
        pg.appendChild(E('text', { x: px + pw / 2, y: py + ph / 2 - fs * .2, 'text-anchor': 'middle', 'font-size': fs * 1.25, 'font-weight': 800, fill: t.stroke }, p.t));
        if (ph > fs * 3) pg.appendChild(E('text', { x: px + pw / 2, y: py + ph / 2 + fs, 'text-anchor': 'middle', 'font-size': fs * .72, fill: '#495057' }, `${m(p.w)} × ${m(p.h)} ม.`));
        if (ph > fs * 4.4) pg.appendChild(E('text', { x: px + pw / 2, y: py + ph / 2 + fs * 1.9, 'text-anchor': 'middle', 'font-size': fs * .62, fill: '#868e96' }, sub));
      });
      const ST = { inner: { stroke: '#212529', w: 5 }, edge: { stroke: '#495057', w: 4 }, free: { stroke: '#c92a2a', w: 2, dash: '7 5' }, sogedge: { stroke: '#868e96', w: 1.5 },
        cont: { stroke: '#adb5bd', w: 1, dash: '2 4' }, nobeam: { stroke: '#7048e8', w: 1.5, dash: '3 4' }, joint: { stroke: '#495057', w: 2.5, dash: '10 3 2 3' } };
      A.segs.forEach(s => {
        const [ax, ay] = s.o === 'h' ? W2S(s.a, s.c) : W2S(s.c, s.a), [bx, by] = s.o === 'h' ? W2S(s.b, s.c) : W2S(s.c, s.b), st = ST[s.kind];
        const isSelE = selEdge === s.key;
        if (isSelE) sv.appendChild(E('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: '#1f6feb', 'stroke-width': 11, opacity: .35, 'stroke-linecap': 'round', 'pointer-events': 'none' }));
        sv.appendChild(E('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: st.stroke, 'stroke-width': st.w, 'stroke-dasharray': st.dash || '', 'stroke-linecap': 'round', 'pointer-events': 'none' }));
        if (s.set && s.set.bw) { const mx = (ax + bx) / 2, my = (ay + by) / 2; sv.appendChild(E('text', { x: mx + (s.o === 'v' ? 6 : 0), y: my - (s.o === 'h' ? 6 : 0), 'font-size': 10, fill: '#495057', 'pointer-events': 'none' }, `คาน ${u.out(s.set.bw)}`)); }
        // แถบแตะขอบ (กว้างพอสำหรับนิ้ว) — ไม่ทับแผ่นมากนัก
        sv.appendChild(E('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: 'transparent', 'stroke-width': 14, 'data-edge': s.key, style: 'cursor:pointer' }));
      });
      A.gaps.forEach(gp => { const [ax, ay] = gp.o === 'h' ? W2S(gp.a, gp.c1) : W2S(gp.c1, gp.a), [bx, by] = gp.o === 'h' ? W2S(gp.b, gp.c2) : W2S(gp.c2, gp.b);
        sv.appendChild(E('rect', { x: Math.min(ax, bx) - 2, y: Math.min(ay, by) - 2, width: Math.abs(bx - ax) + 4, height: Math.abs(by - ay) + 4, fill: '#ffd8a8', stroke: '#f08c00', 'stroke-width': 1.5, 'pointer-events': 'none' }));
        sv.appendChild(E('text', { x: (ax + bx) / 2, y: (ay + by) / 2 - 6, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#d9480f', 'pointer-events': 'none' }, `ช่องว่าง ${u.out(gp.d)} ${u.t}`)); });
      A.mis.forEach(mp => { const [px, py] = W2S(mp.x, mp.y);
        sv.appendChild(E('circle', { cx: px, cy: py, r: 13, fill: 'rgba(240,140,0,.25)', stroke: '#f08c00', 'stroke-width': 2, 'pointer-events': 'none' }));
        sv.appendChild(E('text', { x: px + 16, y: py - 8, 'font-size': 11, 'font-weight': 700, fill: '#d9480f', 'pointer-events': 'none' }, `คานเหลื่อม ${u.out(mp.d)} ${u.t}`)); });
      A.warns.filter(w => w.type === 'overlap').forEach(w => { const [px, py] = W2S(w.x, w.y);
        sv.appendChild(E('rect', { x: px, y: py, width: w.w * view.s, height: w.h * view.s, fill: 'rgba(201,42,42,.25)', stroke: '#c92a2a', 'stroke-width': 2, 'pointer-events': 'none' }));
        sv.appendChild(E('text', { x: px + w.w * view.s / 2, y: py + w.h * view.s / 2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#c92a2a', 'pointer-events': 'none' }, 'ซ้อนทับ!')); });
      if (S.panels.length) { const bx0 = Math.min(...S.panels.map(p => p.x)), bx1 = Math.max(...S.panels.map(p => p.x + p.w)), by0 = Math.min(...S.panels.map(p => p.y)), by1 = Math.max(...S.panels.map(p => p.y + p.h));
        const [ax, ay] = W2S(bx0, by0), [bx, byy] = W2S(bx1, by1);
        sv.appendChild(E('line', { x1: ax, y1: ay - 22, x2: bx, y2: ay - 22, stroke: '#868e96' })); sv.appendChild(E('text', { x: (ax + bx) / 2, y: ay - 28, 'text-anchor': 'middle', 'font-size': 11, fill: '#495057' }, `${m(bx1 - bx0)} ม.`));
        sv.appendChild(E('line', { x1: ax - 22, y1: ay, x2: ax - 22, y2: byy, stroke: '#868e96' })); sv.appendChild(E('text', { x: ax - 28, y: (ay + byy) / 2, 'text-anchor': 'middle', 'font-size': 11, fill: '#495057', transform: `rotate(-90 ${ax - 28} ${(ay + byy) / 2})` }, `${m(by1 - by0)} ม.`)); }
      if (sel) { const [px, py] = W2S(sel.x + sel.w, sel.y + sel.h);
        sv.appendChild(E('rect', { x: px - 12, y: py - 12, width: 24, height: 24, rx: 5, fill: '#fff', stroke: '#1f6feb', 'stroke-width': 2.5, 'data-handle': 1, style: 'cursor:nwse-resize' }));
        sv.appendChild(E('path', { d: `M${px - 5},${py + 3} L${px + 3},${py - 5} M${px},${py + 4} L${px + 4},${py}`, stroke: '#1f6feb', 'stroke-width': 1.6, 'pointer-events': 'none' })); }
      guides.forEach(gd => { if (gd.o === 'v') { const [px] = W2S(gd.c, 0); sv.appendChild(E('line', { x1: px, y1: 0, x2: px, y2: r.height, stroke: '#f03e3e', 'stroke-width': 1, 'stroke-dasharray': '4 3', 'pointer-events': 'none' })); }
        else { const [, py] = W2S(0, gd.c); sv.appendChild(E('line', { x1: 0, y1: py, x2: r.width, y2: py, stroke: '#f03e3e', 'stroke-width': 1, 'stroke-dasharray': '4 3', 'pointer-events': 'none' })); } });
      side();
    }

    /* แผงขวา */
    function side() {
      const el = root.querySelector('#slSide');
      const cnt = k => A.segs.filter(s => s.kind === k).length;
      const ov = A.warns.filter(w => w.type === 'overlap'), cf = A.warns.filter(w => w.type === 'cantfree');
      let h = '';
      const es = selEdge && A.segs.find(s => s.key === selEdge);
      if (es) {
        const name = { inner: 'คานภายใน (พื้นต่อเนื่อง)', nobeam: 'ไม่มีคาน (พื้นต่อกันเป็นผืนเดียว)', edge: 'คานขอบนอก', free: 'ขอบอิสระ (ปลายพื้นยื่น)', sogedge: 'ขอบพื้นวางบนดิน', cont: 'พื้นวางบนดิน ต่อเนื่อง', joint: 'รอยต่อพื้นวางบนดิน' }[es.kind];
        const beamy = es.kind === 'inner' || es.kind === 'edge';
        h += `<h3>ขอบที่เลือก</h3><div class="info"><b>${name}</b><br>ยาว ${m(es.b - es.a)} ม. · ${es.q ? `${es.p.t} | ${es.q.t}` : es.p.t}</div>
          ${es.kind === 'inner' || es.kind === 'nobeam' ? `<label>ขอบนี้<select id="seBeam"><option value="beam" ${es.kind === 'inner' ? 'selected' : ''}>มีคาน</option><option value="nobeam" ${es.kind === 'nobeam' ? 'selected' : ''}>ไม่มีคาน (เช่น แนวคานซอยที่ไม่ต่อถึง)</option></select></label>` : ''}
          ${es.kind === 'cont' || es.kind === 'joint' ? `<label>ขอบนี้<select id="seJoint"><option value="cont" ${es.kind === 'cont' ? 'selected' : ''}>เทต่อเนื่อง</option><option value="joint" ${es.kind === 'joint' ? 'selected' : ''}>รอยต่อ (เหล็กไม่วิ่งต่อ)</option></select></label>` : ''}
          ${beamy ? `<label>ความกว้างคาน (${u.t})<input id="seBw" type="number" step="${u.step(10)}" value="${u.out(es.set.bw || state.project.slabBeamWidth || 200)}"></label><p class="hint2">ค่าเริ่มต้น ${u.out(state.project.slabBeamWidth || 200)} ${u.t} จากกฎโครงการ · ใช้หาระยะว่างและระยะฝัง</p>` : ''}
          <div class="row"><button id="seClose">ปิด</button></div><hr>`;
      } else if (sel) {
        h += `<h3>แผ่นที่เลือก</h3>
          <label>แบบพื้น<select id="spT">${Object.keys(T).map(k => `<option value="${k}" ${k === sel.t ? 'selected' : ''}>${k} — ${KIND_T[T[k].kind]}</option>`).join('')}</select></label>
          <label>Lx (ม.)<input id="spW" type="number" step="0.05" value="${m(sel.w)}"></label>
          <label>Ly (ม.)<input id="spH" type="number" step="0.05" value="${m(sel.h)}"></label>
          <label>มุมซ้ายบน X (ม.)<input id="spX" type="number" step="0.05" value="${m(sel.x)}"></label>
          <label>มุมซ้ายบน Y (ม.)<input id="spY" type="number" step="0.05" value="${m(sel.y)}"></label>
          <div class="row"><button id="spRot">หมุน 90°</button><button id="spDup">ทำซ้ำ</button><button id="spDel" class="danger">ลบ</button></div>
          <div class="info">${panelInfo(sel)}</div><hr>`;
      } else h += `<h3>แตะแผ่นหรือขอบเพื่อแก้ค่า</h3>`;
      h += `<h3>โปรแกรมอ่านจากผัง</h3><div class="info">
        แผ่นพื้น <b>${S.panels.length}</b> แผ่น<br>คานภายใน (พื้นต่อเนื่อง) <b>${cnt('inner')}</b> ช่วง<br>คานขอบนอก <b>${cnt('edge')}</b> ช่วง<br>ขอบอิสระ (พื้นยื่น) <b>${cnt('free')}</b> ช่วง
        ${cnt('nobeam') ? `<br>ขอบไม่มีคาน <b>${cnt('nobeam')}</b> ช่วง` : ''}${cnt('joint') ? `<br>รอยต่อพื้นวางบนดิน <b>${cnt('joint')}</b> ช่วง` : ''}
        ${ov.length ? `<br><span class="warnl">⚠ แผ่นซ้อนทับ ${ov.length} จุด</span>` : ''}
        ${A.gaps.length ? `<br><span class="gapl">⚠ ขอบเกือบชนแต่มีช่องว่าง ${A.gaps.length} จุด</span>` : ''}
        ${A.mis.length ? `<br><span class="gapl">⚠ คานเหลื่อมไม่ตรงแนว ${A.mis.length} จุด</span>` : ''}
        ${cf.map(w => `<br><span class="warnl">⚠ พื้นยื่น ${w.p.t} ไม่ได้ยึดกับแผ่นใด</span>`).join('')}
        ${S.panels.length && !ov.length && !A.gaps.length && !A.mis.length && !cf.length ? '<br><span class="okl">✓ ผังเรียบร้อย</span>' : ''}
      </div>
      <h3>สัญลักษณ์</h3><div class="slegend">
        <div><i style="border-top:5px solid #212529"></i>คานภายใน — พื้นต่อเนื่อง</div>
        <div><i style="border-top:4px solid #495057"></i>คานขอบนอก</div>
        <div><i style="border-top:2px dashed #c92a2a"></i>ขอบอิสระ (ปลายพื้นยื่น)</div>
        <div><i style="border-top:2px dotted #7048e8"></i>ขอบไม่มีคาน</div>
        <div><i style="border-top:1.5px solid #868e96"></i>ขอบพื้นวางบนดิน</div>
        <div><i style="border-top:2.5px dashed #495057"></i>รอยต่อพื้นวางบนดิน</div>
        <div><i style="height:10px;background:#ffd8a8;border:1px solid #f08c00"></i>ขอบเกือบชน (ช่องว่าง)</div>
        <div><i style="height:10px;background:rgba(240,140,0,.25);border:1px solid #f08c00;border-radius:6px"></i>คานเหลื่อมไม่ตรงแนว (≤ 30 ซม.)</div>
        <div><i style="height:10px;background:rgba(201,42,42,.25);border:1px solid #c92a2a"></i>ซ้อนทับ</div>
      </div>
      <h3>แบบพื้น</h3><div class="stypes">${Object.entries(T).map(([k, t]) => `<div><span class="sw" style="background:${t.col};border-color:${t.stroke}"></span><b>${k}</b> ${KIND_T[t.kind]} หนา ${u.out(t.t)} ${u.t}</div>`).join('')}
        <p class="hint2">เหล็กเสริมของแต่ละแบบจะกำหนดในขั้นที่ 2</p></div>`;
      el.innerHTML = h;
      if (es) {
        const b = el.querySelector('#seBeam'); if (b) b.onchange = () => { push(); setEdge(es, { nobeam: b.value === 'nobeam' }); };
        const j = el.querySelector('#seJoint'); if (j) j.onchange = () => { push(); setEdge(es, { joint: j.value === 'joint' }); };
        const w = el.querySelector('#seBw'); if (w) w.onchange = () => { const v = Math.round(u.in(w.value)); push(); setEdge(es, { bw: v > 0 && v !== (state.project.slabBeamWidth || 200) ? v : null }); };
        el.querySelector('#seClose').onclick = () => { selEdge = null; draw(); };
      } else if (sel) {
        const num = (id, f) => { const i = el.querySelector(id); i.onchange = () => { const v = Math.round((+i.value) * 1000 / GRID) * GRID; if ((f === 'w' || f === 'h') && v < GRID * 4) return draw(); push(); sel[f] = v; save(); draw(); }; };
        num('#spW', 'w'); num('#spH', 'h'); num('#spX', 'x'); num('#spY', 'y');
        el.querySelector('#spT').onchange = e => { push(); sel.t = e.target.value; curType = sel.t; save(); bar(); draw(); };
        el.querySelector('#spRot').onclick = () => { push(); [sel.w, sel.h] = [sel.h, sel.w]; save(); draw(); };
        el.querySelector('#spDup').onclick = () => { push(); const p = { ...sel, id: S.nextId++, x: sel.x + sel.w }; S.panels.push(p); sel = p; save(); draw(); };
        el.querySelector('#spDel').onclick = delSel;
      }
    }
    function setEdge(es, patch) {
      S.edges = S.edges || {}; const cur = { ...(S.edges[es.key] || {}), ...patch };
      Object.keys(cur).forEach(k => { if (cur[k] == null || cur[k] === false) delete cur[k]; });
      if (Object.keys(cur).length) S.edges[es.key] = cur; else delete S.edges[es.key];
      save(); draw();
    }
    function panelInfo(p) {
      const segs = A.segs.filter(s => s.p === p || s.q === p);
      const sideOf = s => s.o === 'h' ? (Math.abs(s.c - p.y) < 1 ? 'บน' : 'ล่าง') : (Math.abs(s.c - p.x) < 1 ? 'ซ้าย' : 'ขวา');
      const names = { inner: 'ต่อเนื่อง', nobeam: 'ไม่มีคาน', edge: 'คานขอบ', free: 'อิสระ', sogedge: 'ขอบพื้น', cont: 'ต่อเนื่อง', joint: 'รอยต่อ' };
      const by = { บน: [], ล่าง: [], ซ้าย: [], ขวา: [] };
      segs.forEach(s => { let txt = names[s.kind]; if (s.q) { const o = s.p === p ? s.q : s.p; txt += ` กับ ${o.t}`; } by[sideOf(s)].push(`${txt} ${m(s.b - s.a)}`); });
      return Object.entries(by).map(([k, v]) => `ขอบ${k}: ${v.join(' + ') || '—'}`).join('<br>');
    }

    /* ลาก / ปรับขนาด / เลื่อน / ซูม (Pointer Events) */
    let drag = null, pinch = null; const pts = new Map();
    const feat = p => ({ x: [p.x, p.x + p.w / 2, p.x + p.w], y: [p.y, p.y + p.h / 2, p.y + p.h] });
    function snapMove(p, nx, ny) {
      const thr = SNAP_PX / view.s, me = { x: [0, p.w / 2, p.w], y: [0, p.h / 2, p.h] }; let best = { x: null, y: null }; guides = [];
      S.panels.forEach(q => { if (q === p) return; const f = feat(q);
        ['x', 'y'].forEach(ax => { const base = ax === 'x' ? nx : ny; me[ax].forEach(off => f[ax].forEach(t => { const d = Math.abs(base + off - t); if (d < thr && (!best[ax] || d < best[ax].d)) best[ax] = { d, v: t - off, c: t }; })); }); });
      if (best.x) guides.push({ o: 'v', c: best.x.c }); if (best.y) guides.push({ o: 'h', c: best.y.c });
      return [best.x ? best.x.v : Math.round(nx / GRID) * GRID, best.y ? best.y.v : Math.round(ny / GRID) * GRID];
    }
    function snapResize(p, rx, ry) {
      const thr = SNAP_PX / view.s; let bx = null, by = null; guides = [];
      S.panels.forEach(q => { if (q === p) return; const f = feat(q); f.x.forEach(t => { const d = Math.abs(rx - t); if (d < thr && (!bx || d < bx.d)) bx = { d, t }; }); f.y.forEach(t => { const d = Math.abs(ry - t); if (d < thr && (!by || d < by.d)) by = { d, t }; }); });
      if (bx) guides.push({ o: 'v', c: bx.t }); if (by) guides.push({ o: 'h', c: by.t });
      const x = bx ? bx.t : Math.round(rx / GRID) * GRID, y = by ? by.t : Math.round(ry / GRID) * GRID;
      return [Math.max(p.x + GRID * 4, x), Math.max(p.y + GRID * 4, y)];
    }
    sv.addEventListener('pointerdown', e => {
      try { sv.setPointerCapture(e.pointerId); } catch (_) {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ox: view.ox, oy: view.oy }; drag = null; return; }
      const r = sv.getBoundingClientRect(), [wx, wy] = S2W(e.clientX - r.left, e.clientY - r.top);
      if (e.target.dataset.handle && sel) { drag = { mode: 'resize', p: sel, before: snap(), moved: false }; return; }
      // หมายเหตุ: ห้ามสร้าง DOM ใหม่ใน pointerdown (pointer capture ยังไม่มีผล → นิ้วบนแท็บเล็ตจะถูกยกเลิก) — วาดใหม่ตอนขยับ/ปล่อย
      if (e.target.dataset.edge) { selEdge = e.target.dataset.edge; sel = null; drag = { mode: 'tap' }; return; }
      const g = e.target.closest('g[data-id]');
      if (g) { const p = S.panels.find(q => q.id == g.dataset.id); sel = p; selEdge = null; curType = p.t; bar();
        drag = { mode: 'move', p, dx: wx - p.x, dy: wy - p.y, before: snap(), moved: false }; S.panels = S.panels.filter(q => q !== p).concat(p); return; }
      drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy, moved: false };
    });
    sv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = sv.getBoundingClientRect();
        const ns = Math.max(.01, Math.min(.5, pinch.s * d / pinch.d)), cx = pinch.cx - r.left, cy = pinch.cy - r.top;
        view.ox = cx - (cx - pinch.ox) * ns / pinch.s; view.oy = cy - (cy - pinch.oy) * ns / pinch.s; view.s = ns; draw(); return; }
      if (!drag) return;
      const r = sv.getBoundingClientRect(), [wx, wy] = S2W(e.clientX - r.left, e.clientY - r.top);
      if (drag.mode === 'tap') return;
      if (drag.mode === 'move') { const [nx, ny] = snapMove(drag.p, wx - drag.dx, wy - drag.dy); if (nx !== drag.p.x || ny !== drag.p.y) drag.moved = true; drag.p.x = nx; drag.p.y = ny; draw(); }
      else if (drag.mode === 'resize') { const [x, y] = snapResize(drag.p, wx, wy); drag.p.w = x - drag.p.x; drag.p.h = y - drag.p.y; drag.moved = true; draw(); }
      else { view.ox = drag.ox + (e.clientX - drag.sx); view.oy = drag.oy + (e.clientY - drag.sy); if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true; draw(); }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (drag) {
        if ((drag.mode === 'move' || drag.mode === 'resize') && drag.moved) { hist.undo.push(drag.before); if (hist.undo.length > 60) hist.undo.shift(); hist.redo = []; save(); bar(); }
        if (drag.mode === 'pan' && !drag.moved) { sel = null; selEdge = null; bar(); }
      }
      drag = null; guides = []; draw(); };
    sv.addEventListener('pointerup', up); sv.addEventListener('pointercancel', up);
    sv.addEventListener('wheel', e => { e.preventDefault(); const r = sv.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top, k = e.deltaY < 0 ? 1.15 : 1 / 1.15, ns = Math.max(.01, Math.min(.5, view.s * k));
      view.ox = cx - (cx - view.ox) * ns / view.s; view.oy = cy - (cy - view.oy) * ns / view.s; view.s = ns; draw(); }, { passive: false });
    const zoomBy = k => { const r = sv.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, ns = Math.max(.01, Math.min(.5, view.s * k)); view.ox = cx - (cx - view.ox) * ns / view.s; view.oy = cy - (cy - view.oy) * ns / view.s; view.s = ns; draw(); };
    function fit() { const r = sv.getBoundingClientRect(); if (!S.panels.length || !r.width) { view = view || { s: 0.06, ox: 60, oy: 60 }; draw(); return; }
      const x0 = Math.min(...S.panels.map(p => p.x)), x1 = Math.max(...S.panels.map(p => p.x + p.w)), y0 = Math.min(...S.panels.map(p => p.y)), y1 = Math.max(...S.panels.map(p => p.y + p.h));
      view = { s: Math.min((r.width - 120) / (x1 - x0), (r.height - 120) / (y1 - y0), .5) }; view.ox = (r.width - (x1 - x0) * view.s) / 2 - x0 * view.s; view.oy = (r.height - (y1 - y0) * view.s) / 2 - y0 * view.s + 10; draw(); }
    root.querySelector('#slZin').onclick = () => zoomBy(1.25); root.querySelector('#slZout').onclick = () => zoomBy(.8); root.querySelector('#slZfit').onclick = fit;
    root._slabKey = e => { if (!(e.ctrlKey || e.metaKey) || root.classList.contains('hide')) return; if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); root.querySelector('#slUndo').click(); }
      if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); root.querySelector('#slRedo').click(); } };
    root._redraw = () => draw();
    if (!resizeBound) { resizeBound = true; window.addEventListener('resize', () => { const r = document.querySelector('#pageSlab'); if (r && !r.classList.contains('hide') && r._redraw) r._redraw(); });
      document.addEventListener('keydown', e => { const r = document.querySelector('#pageSlab'); if (r && r._slabKey) r._slabKey(e); }); }
    bar();
    requestAnimationFrame(() => { if (lastView) { view = lastView; draw(); } else fit(); });
  };
})(window.BCL);
