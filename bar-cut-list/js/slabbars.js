/* พื้น — ขั้นที่ 2: คิดเหล็กจากผัง
   ทุกกลุ่มเหล็ก (group) ใช้รูปแบบเดียว: { layer: bot|top, dir: x|y (ทิศเหล็ก), s0, s1 (ปลายตามทิศเหล็ก), first, s, n (ตำแหน่งตามแนวขวาง),
   ends: [{t: none|h90|h180|emb, leg}, …], bar, label, kind, panels } · หน่วย มม.
   เหล็กล่าง / บนเต็มผืน: ซอยเป็นแถบตามขอบแผ่น → แผ่นติดกัน + เหล็กเหมือนกัน = แนวเหล็กเดียว (วิ่งต่อเนื่องข้ามคาน)
   บน L/4: ทุกช่วงคาน · พื้นยื่น: เหล็กบนตั้งฉากขอบยึด + เหล็กกระจาย · กฎ @ ไม่เท่ากัน: ตัวที่แข็งแรงกว่าชนะ (เทียบ As/ม.) */
(function (BCL) {
  const NS = 'http://www.w3.org/2000/svg';
  const E = (t, a, tx) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (tx != null) e.textContent = tx; return e; };
  const EDGE_OFF = 50;
  const BASE = { cover: 25, bx: ['DB12', 200], by: ['DB12', 200], top: 'L4', tx: ['DB12', 200], ty: ['DB12', 200],
    ext: 'L4', extVal: 1000, extBasis: 'max', extFrom: 'center', endBeam: 'emb', embed: 'ld', embedVal: 600, endFree: 'h90', layers: 1 };
  const KIND_BASE = {
    slab: {}, cant: { top: 'cant', tx: ['DB12', 150], ty: ['RB9', 200], bx: ['RB9', 200], by: ['RB9', 200] },
    sog: { top: 'none', cover: 50, bx: ['RB9', 200], by: ['RB9', 200], tx: ['RB9', 200], ty: ['RB9', 200], endFree: 'none' },
  };
  BCL.slabTypeFill = (t) => { const d = { ...BASE, ...(KIND_BASE[t.kind] || {}) }; Object.keys(d).forEach(k => { if (t[k] == null) t[k] = Array.isArray(d[k]) ? d[k].slice() : d[k]; }); if (t.kind === 'cant') t.top = 'cant'; return t; };
  BCL.ldLen = (state, bar) => { const L = state.project.ld || { rb: { factor: 40, min: 300 }, db: { factor: 40, min: 300 } }, r = /^RB/.test(bar) ? L.rb : L.db; return Math.max(r.min || 0, Math.round((r.factor || 40) * BCL.barD(bar))); };
  const asPerM = ([bar, s]) => { const d = BCL.barD(bar); return Math.PI * d * d / 4 * 1000 / s; };
  const key = a => a.join('@');

  BCL.slabBars = function (state) {
    const S = state.slab, T = state.project.slabTypes, A = BCL.slabAnalyze(state), bw0 = state.project.slabBeamWidth || 200;
    const ty = p => BCL.slabTypeFill(T[p.t] || T.S1), kind = p => ty(p).kind;
    const groups = [], warns = [];
    const bwOf = sg => (sg && sg.set && sg.set.bw) || bw0;
    // หาขอบ (seg) ที่แนว c ทิศ o คลุมช่วง [a,b]
    const segAt = (o, c, a, b, pred) => A.segs.filter(s => s.o === o && Math.abs(s.c - c) < .5 && s.a < b - .5 && s.b > a + .5 && (!pred || pred(s)));
    const beamy = s => s.kind === 'inner' || s.kind === 'edge';
    const legH90 = t => Math.max(0, t.t - 2 * t.cover);
    const h180 = bar => Math.max(4 * BCL.barD(bar), 65);
    const embLeg = (t, bar, bw) => { const L = t.embed === 'custom' ? t.embedVal : BCL.ldLen(state, bar); return Math.max(0, Math.round(L - (bw - t.cover))); };
    const extOf = (t, Lcc, bw) => { const Ln = t.extFrom === 'face' ? Lcc - bw : Lcc; const e = t.ext === 'L3' ? Ln / 3 : t.ext === 'custom' ? t.extVal : Ln / 4; return Math.round(e + (t.extFrom === 'face' ? bw / 2 : 0)); };

    /* ---------- ปลายแนวเหล็ก (ext = ระยะเลยแนวขอบออกไป, + = ออกนอกแผ่น) ---------- */
    function endAt(run, atStart, layer) {
      const dir = run.dir, p = atStart ? run.panels[0] : run.panels[run.panels.length - 1], t = ty(p), bar = run.spec[0];
      const v = atStart ? run.a0 : run.a1, o = dir === 'x' ? 'v' : 'h';
      const sg = segAt(o, v, run.c0, run.c1)[0], k = sg ? sg.kind : 'edge', bw = bwOf(sg);
      const nb = sg && sg.q ? (sg.p === p ? sg.q : sg.p) : null;
      if (k === 'free' || k === 'sogedge' || k === 'joint') {
        const e = t.endFree === 'h180' ? { t: 'h180', leg: h180(bar) } : t.endFree === 'h90' ? { t: 'h90', leg: legH90(t) } : { t: 'none', leg: 0 };
        return { ext: -t.cover, end: e, why: k === 'free' ? 'ปลายยื่น' : k === 'joint' ? 'รอยต่อ' : 'ขอบพื้น' };
      }
      if ((k === 'nobeam' || k === 'cont') && nb) {   // ไม่มีคาน / พื้นวางบนดินต่อเนื่อง แต่เหล็กต่างแบบ → ทาบกันที่แนวรอยต่อ
        return { ext: Math.round(BCL.lapLen(state, bar) / 2), end: { t: 'none', leg: 0 }, why: `ทาบกับ ${nb.t} (ต่างแบบ)` };
      }
      if (k === 'inner' && nb) {   // แผ่นข้างเคียงเหล็กต่างกัน
        if (layer === 'top' && ty(nb).top === 'L4' && run.mode === 'full') {
          const nt = ty(nb), Ln = dir === 'x' ? nb.w : nb.h;
          if (asPerM(run.spec) >= asPerM(dir === 'x' ? nt.tx : nt.ty)) return { ext: extOf(nt, Ln, bw), end: { t: 'none', leg: 0 }, why: `เลยคานเข้า ${nb.t} (แบบ ข)` };
          return { ext: bw / 2 - t.cover, end: { t: 'none', leg: 0 }, why: 'จบในคาน (@ ไม่เท่ากัน)' };
        }
        return { ext: bw / 2 - t.cover, end: { t: 'none', leg: 0 }, why: `จบในคาน (ต่างแบบกับ ${nb.t})` };
      }
      // คานขอบ
      const e = t.endBeam === 'emb' ? { t: 'emb', leg: embLeg(t, bar, bw) } : { t: 'none', leg: 0 };
      return { ext: bw / 2 - t.cover, end: e, why: t.endBeam === 'emb' ? 'งอ 90° ฝังคานขอบ' : 'ตรงเข้าคานขอบ' };
    }

    /* ---------- ซอยแถบ ---------- */
    function strips(dir, field, filter, layer) {
      const ps = S.panels.filter(filter); if (!ps.length) return;
      const A0 = p => dir === 'x' ? p.x : p.y, AL = p => dir === 'x' ? p.w : p.h, C0 = p => dir === 'x' ? p.y : p.x, CL = p => dir === 'x' ? p.h : p.w;
      const cs = [...new Set(ps.flatMap(p => [C0(p), C0(p) + CL(p)]))].sort((a, b) => a - b);
      const out = []; let open = {};
      for (let i = 0; i < cs.length - 1; i++) {
        const ca = cs[i], cb = cs[i + 1];
        const row = ps.filter(p => C0(p) <= ca + .5 && C0(p) + CL(p) >= cb - .5).sort((a, b) => A0(a) - A0(b));
        const runs = [];
        row.forEach(p => {
          const r = runs[runs.length - 1], sp = ty(p)[field];
          const joined = r && Math.abs(r.a1 - A0(p)) < .5 && key(r.spec) === key(sp) && (kind(p) === 'sog') === (kind(r.panels[0]) === 'sog')
            && !segAt(dir === 'x' ? 'v' : 'h', A0(p), ca, cb, s => s.kind === 'joint').length;
          if (joined) { r.panels.push(p); r.a1 = A0(p) + AL(p); } else runs.push({ panels: [p], a0: A0(p), a1: A0(p) + AL(p), spec: sp });
        });
        const nopen = {};
        runs.forEach(r => { const k = `${r.a0}|${r.a1}|${r.panels.map(p => p.id).join(',')}`;
          if (open[k]) { open[k].c1 = cb; nopen[k] = open[k]; } else { const o = { dir, field, layer, mode: layer === 'top' ? 'full' : null, panels: r.panels, a0: r.a0, a1: r.a1, c0: ca, c1: cb, spec: r.spec }; out.push(o); nopen[k] = o; } });
        open = nopen;
      }
      out.forEach(run => {
        const t0 = ty(run.panels[0]), [bar, s] = run.spec, o = dir === 'x' ? 'h' : 'v';
        const ded = c => { const sg = segAt(o, c, run.a0, run.a1); if (!sg.length) return 0;
          const bm = sg.find(beamy); if (bm) return bwOf(bm) / 2 + EDGE_OFF; if (sg.some(x => x.kind === 'free' || x.kind === 'sogedge' || x.kind === 'joint')) return t0.cover + EDGE_OFF / 2; return 0; };
        const dA = ded(run.c0), dB = ded(run.c1), across = run.c1 - run.c0 - dA - dB;
        const n = Math.max(1, Math.floor(across / s + 1e-6) + 1);
        const e0 = endAt(run, true, layer), e1 = endAt(run, false, layer);
        groups.push({ layer, dir, kind: layer === 'top' ? 'full' : 'bot', bar, s, n, first: run.c0 + dA, s0: run.a0 - e0.ext, s1: run.a1 + e1.ext,
          ends: [e0.end, e1.end], why: [e0.why, e1.why], panels: run.panels, cover: t0.cover,
          label: `${layer === 'top' ? 'บน' : 'ล่าง'} ${dir.toUpperCase()}${layer === 'top' ? ' เต็มผืน' : ''}` });
      });
    }
    const slabish = p => kind(p) !== 'sog', sog = p => kind(p) === 'sog';
    strips('x', 'bx', slabish, 'bot'); strips('y', 'by', slabish, 'bot');
    strips('x', 'bx', sog, 'bot'); strips('y', 'by', sog, 'bot');
    const fullTop = p => kind(p) === 'slab' && ty(p).top === 'full';
    strips('x', 'tx', fullTop, 'top'); strips('y', 'ty', fullTop, 'top');
    const sog2 = p => kind(p) === 'sog' && ty(p).layers === 2;
    strips('x', 'tx', sog2, 'top'); strips('y', 'ty', sog2, 'top');

    /* ---------- บน L/4 ที่คาน + พื้นยื่น ---------- */
    A.segs.forEach(sg => {
      const vert = sg.o === 'v', dir = vert ? 'x' : 'y', fld = vert ? 'tx' : 'ty', Lcc = p => vert ? p.w : p.h, bw = bwOf(sg);
      const pt = ty(sg.p), pk = pt.kind;
      const push = (o) => groups.push({ layer: 'top', dir, ...o });
      if (sg.kind === 'inner') {
        const q = sg.q, qt = ty(q), qk = qt.kind;
        if (pk === 'sog' || qk === 'sog') return;
        if (pk === 'cant' || qk === 'cant') {
          const c = pk === 'cant' ? sg.p : q, b = c === sg.p ? q : sg.p, ct = ty(c), [bar, s] = ct.tx, Lc = Lcc(c);
          const toward = (vert ? c.x < sg.c : c.y < sg.c) ? -1 : 1;   // ทิศจากคานไปปลายยื่น
          const tip = Lc - ct.cover, back = Math.max(Lc, extOf(ty(b).kind === 'slab' ? ty(b) : ct, Lcc(b), bw));
          const fe = ct.endFree === 'h180' ? { t: 'h180', leg: h180(bar) } : ct.endFree === 'h90' ? { t: 'h90', leg: legH90(ct) } : { t: 'none', leg: 0 };
          const s0 = toward < 0 ? sg.c - tip : sg.c - back, s1 = toward < 0 ? sg.c + back : sg.c + tip;
          push({ kind: 'cant', bar, s, n: Math.floor((sg.b - sg.a - 2 * EDGE_OFF) / s) + 1, first: sg.a + EDGE_OFF, s0, s1,
            ends: toward < 0 ? [fe, { t: 'none', leg: 0 }] : [{ t: 'none', leg: 0 }, fe], why: toward < 0 ? ['ปลายยื่น', `ยึดเข้า ${b.t}`] : [`ยึดเข้า ${b.t}`, 'ปลายยื่น'], panels: [c, b], label: `พื้นยื่น ${c.t} (บนหลัก)` });
          distBars(c, sg, ct, vert);
          return;
        }
        if (pt.top === 'full' && qt.top === 'full') return;
        if (pt.top === 'none' || qt.top === 'none') { if (pt.top === 'none' && qt.top === 'none') return; }
        let spec, e0, e1, why;
        const extP = extOf(pt, Lcc(sg.p), bw), extQ = extOf(qt, Lcc(q), bw);
        const extBoth = pt.extBasis === 'each' ? null : Math.max(extP, extQ);
        if (pt.top === 'L4' && qt.top === 'L4') {
          const sp = pt[fld], sq = qt[fld]; spec = asPerM(sp) >= asPerM(sq) ? sp : sq;
          if (key(sp) !== key(sq)) warns.push({ seg: sg, text: `@ ไม่เท่ากัน — ใช้ ${spec[0]}@${spec[1] / 10} ข้ามคาน` });
          e0 = extBoth ?? extP; e1 = extBoth ?? extQ; why = ['L/4', 'L/4'];
        } else {   // เต็มผืน | L/4
          const F = pt.top === 'full' ? sg.p : q, Lp = F === sg.p ? q : sg.p, Ft = ty(F), Lt = ty(Lp);
          if (Lt.top !== 'L4') return;
          if (asPerM(Ft[fld]) >= asPerM(Lt[fld])) return;   // แบบ ข: ตะแกรงเต็มผืนวิ่งเลยคานเข้าไปเอง (คิดในแถบแล้ว)
          spec = Lt[fld]; warns.push({ seg: sg, text: `@ ไม่เท่ากัน — ใช้เหล็กของ ${Lp.t} ข้ามคาน` });
          const ld = BCL.ldLen(state, spec[0]), eL = extOf(Lt, Lcc(Lp), bw), eF = bw / 2 + ld;
          if (Lp === sg.p) { e0 = eL; e1 = eF; why = ['L/4', `ทาบตะแกรง ${F.t} (Ld)`]; } else { e0 = eF; e1 = eL; why = [`ทาบตะแกรง ${F.t} (Ld)`, 'L/4']; }
        }
        const [bar, s] = spec;
        push({ kind: 'sup', bar, s, n: Math.floor((sg.b - sg.a - bw - 2 * EDGE_OFF) / s) + 1, first: sg.a + bw / 2 + EDGE_OFF, s0: sg.c - e0, s1: sg.c + e1,
          ends: [{ t: 'none', leg: 0 }, { t: 'none', leg: 0 }], why, panels: [sg.p, q], label: `บน ข้ามคาน ${sg.p.t}|${q.t}` });
      } else if (sg.kind === 'edge') {
        if (pk === 'cant') {   // พื้นยื่นยึดคาน (ข้างหลังไม่มีพื้น)
          const ct = pt, c = sg.p, [bar, s] = ct.tx, Lc = Lcc(c), toward = (vert ? c.x + c.w / 2 < sg.c : c.y + c.h / 2 < sg.c) ? -1 : 1;
          const tip = Lc - ct.cover, intoBeam = bw / 2 - ct.cover;
          const fe = ct.endFree === 'h180' ? { t: 'h180', leg: h180(bar) } : ct.endFree === 'h90' ? { t: 'h90', leg: legH90(ct) } : { t: 'none', leg: 0 };
          const be = { t: 'emb', leg: embLeg(ct, bar, bw) };
          push({ kind: 'cant', bar, s, n: Math.floor((sg.b - sg.a - 2 * EDGE_OFF) / s) + 1, first: sg.a + EDGE_OFF,
            s0: toward < 0 ? sg.c - tip : sg.c - intoBeam, s1: toward < 0 ? sg.c + intoBeam : sg.c + tip,
            ends: toward < 0 ? [fe, be] : [be, fe], why: toward < 0 ? ['ปลายยื่น', 'งอ 90° ฝังคาน'] : ['งอ 90° ฝังคาน', 'ปลายยื่น'], panels: [c], label: `พื้นยื่น ${c.t} (บนหลัก)` });
          distBars(c, sg, ct, vert);
          return;
        }
        if (pk !== 'slab' || pt.top !== 'L4') return;
        const [bar, s] = pt[fld], inward = (vert ? Math.abs(sg.c - sg.p.x) < .5 : Math.abs(sg.c - sg.p.y) < .5) ? 1 : -1;
        const ext = extOf(pt, Lcc(sg.p), bw), intoBeam = bw / 2 - pt.cover;
        const be = pt.endBeam === 'emb' ? { t: 'emb', leg: embLeg(pt, bar, bw) } : { t: 'none', leg: 0 };
        push({ kind: 'edge', bar, s, n: Math.floor((sg.b - sg.a - bw - 2 * EDGE_OFF) / s) + 1, first: sg.a + bw / 2 + EDGE_OFF,
          s0: inward > 0 ? sg.c - intoBeam : sg.c - ext, s1: inward > 0 ? sg.c + ext : sg.c + intoBeam,
          ends: inward > 0 ? [be, { t: 'none', leg: 0 }] : [{ t: 'none', leg: 0 }, be], why: inward > 0 ? [be.t === 'emb' ? 'งอ 90° ฝังคานขอบ' : 'ตรงเข้าคานขอบ', 'L/4'] : ['L/4', be.t === 'emb' ? 'งอ 90° ฝังคานขอบ' : 'ตรงเข้าคานขอบ'],
          panels: [sg.p], label: `บน คานขอบ ${sg.p.t}` });
      }
    });
    function distBars(c, sg, ct, vert) {   // เหล็กกระจายในพื้นยื่น (ขนานขอบยึด)
      const [bar, s] = ct.ty, Lc = vert ? c.w : c.h, toward = (vert ? c.x + c.w / 2 < sg.c : c.y + c.h / 2 < sg.c) ? -1 : 1;
      const n = Math.max(1, Math.floor((Lc - ct.cover - EDGE_OFF) / s) + 1);
      const first = toward < 0 ? sg.c - EDGE_OFF - (n - 1) * s : sg.c + EDGE_OFF;
      groups.push({ layer: 'top', dir: vert ? 'y' : 'x', kind: 'dist', bar, s, n, first, s0: sg.a + ct.cover, s1: sg.b - ct.cover,
        ends: [{ t: 'none', leg: 0 }, { t: 'none', leg: 0 }], why: ['ขอบพื้น', 'ขอบพื้น'], panels: [c], label: `พื้นยื่น ${c.t} (กระจาย)` });
    }

    /* ---------- ค่าที่ผู้ใช้แก้ (S.ovr[key] = { n, a, l0, l1 }) ---------- */
    const ovr = S.ovr || {};
    groups.forEach(g => {
      g.key = `${g.layer}|${g.dir}|${g.kind}|${Math.round(g.first)}|${Math.round(g.s0)}|${Math.round(g.s1)}`;
      g.calc = { n: g.n, a: Math.round(g.s1 - g.s0), l0: g.ends[0].leg || 0, l1: g.ends[1].leg || 0 };
      const o = ovr[g.key] || {}; g.ed = {};
      if (o.n != null) { if (g.n > 1 && o.n > 1) g.s = Math.round((g.n - 1) * g.s / (o.n - 1)); g.n = o.n; g.ed.n = 1; }   // จำนวนที่แก้ → เฉลี่ยระยะในช่วงเดิม
      if (o.a != null) { g.s1 = g.s0 + o.a; g.ed.a = 1; }
      ['l0', 'l1'].forEach((f, i) => { if (o[f] != null && g.ends[i].t !== 'none') { g.ends[i] = { ...g.ends[i], leg: o[f] }; g.ed[f] = 1; } });
      g.isEd = Object.keys(g.ed).length > 0;
    });
    /* ---------- ความยาว / ต่อทาบ / น้ำหนัก ---------- */
    groups.forEach((g, i) => {
      g.id = i; g.n = Math.max(0, g.n);
      g.straight = Math.round(g.s1 - g.s0);
      g.total = Math.round(g.straight + g.ends.reduce((a, e) => a + (e.leg || 0), 0));
      const stock = state.project.stock.bySize[g.bar] || state.project.stock.default, lap = BCL.lapLen(state, g.bar);
      g.pcs = g.total > stock ? Math.ceil((g.total - lap) / (stock - lap)) : 1; g.lap = g.pcs > 1 ? lap : 0;
      g.cutTotal = g.total + (g.pcs - 1) * lap;
      g.weight = g.n * g.cutTotal / 1000 * BCL.bar(g.bar).w;
      g.last = g.first + (g.n - 1) * g.s;
    });
    return { groups: groups.filter(g => g.n > 0 && g.straight > 0), warns, A };
  };

  /* ---------- แถวรายการตัด (รูปทรง G: ช่วงตรง + ปลาย 90°/180°) — ยาวเกินเหล็กเส้นแบ่งท่อนเท่าๆ กัน + ทาบ ---------- */
  BCL.slabRows = function (state, res) {
    const rows = [];
    res.groups.forEach(g => {
      const up = g.layer === 'bot' && g.ends.some(e => e.t === 'h90' || e.t === 'h180');
      const mk = (a, e0, e1) => ({ k: 'G', a: Math.round(a), t0: e0 ? e0.t : 'none', l0: e0 && e0.t !== 'none' ? Math.round(e0.leg) : 0, t1: e1 ? e1.t : 'none', l1: e1 && e1.t !== 'none' ? Math.round(e1.leg) : 0, up });
      const calcG = { ...g, ends: [{ ...g.ends[0], leg: g.calc.l0 }, { ...g.ends[1], leg: g.calc.l1 }] };
      const pieces = [];
      if (g.pcs <= 1) pieces.push([g.straight, g.ends[0], g.ends[1], g.calc.a, calcG.ends[0], calcG.ends[1]]);
      else {
        const tot = g.straight + (g.pcs - 1) * g.lap, each = Math.ceil(tot / g.pcs / 10) * 10;
        for (let i = 0; i < g.pcs; i++) { const a = i < g.pcs - 1 ? each : tot - each * (g.pcs - 1);
          pieces.push([a, i === 0 ? g.ends[0] : null, i === g.pcs - 1 ? g.ends[1] : null, a, i === 0 ? calcG.ends[0] : null, i === g.pcs - 1 ? calcG.ends[1] : null]); }
      }
      pieces.forEach(([a, e0, e1, ca, ce0, ce1], i) => {
        const shape = mk(a, e0, e1), calcShape = mk(g.pcs > 1 ? ca : g.calc.a, ce0, ce1);
        const sum = Math.round(BCL.fLenOf(shape)), bends = BCL.fBendsOf(shape), deduct = BCL.bendDeduct(state, g.bar, bends), cut = sum - deduct;
        const edited = {}; if (g.ed.a) edited.a = 1; if (g.ed.l0 && e0) edited.l0 = 1; if (g.ed.l1 && e1) edited.l1 = 1;
        rows.push({ key: g.key + '|' + i, gid: g.id, label: `${g.label}${g.pcs > 1 ? ` ท่อน ${i + 1}/${g.pcs}` : ''}`, note: (g.panels || []).map(p => p.t).join('→') + (g.pcs > 1 ? ` · ทาบ ${g.lap}` : ''),
          bar: g.bar, shape, calcShape, code: BCL.fCode(shape), edited, isEd: Object.keys(edited).length > 0, qtyEd: !!g.ed.n,
          sum, calcSum: Math.round(BCL.fLenOf(calcShape)), bends, deduct, cut, qty: g.n, weight: g.n * cut / 1000 * BCL.bar(g.bar).w, layer: g.layer });
      });
    });
    return rows;
  };

  /* ---------- วาดเหล็กบนแปลน ---------- */
  const COLS = { bot: { x: '#d9480f', y: '#f76707' }, top: { x: '#1864ab', y: '#4dabf7' } };
  BCL.slabColors = COLS;
  BCL.slabDrawBars = function (sv, res, layer, W2S, pick, u) {
    const g = E('g', {}); sv.appendChild(g);
    const P = (dir, along, across) => dir === 'x' ? W2S(along, across) : W2S(across, along);
    res.groups.filter(r => r.layer === layer).forEach(r => {
      const col = COLS[layer][r.dir], hi = pick === r.id;
      for (let k = 0; k < r.n; k++) { const c = r.first + k * r.s, [x1, y1] = P(r.dir, r.s0, c), [x2, y2] = P(r.dir, r.s1, c);
        g.appendChild(E('line', { x1, y1, x2, y2, stroke: col, 'stroke-width': hi ? 1.6 : 1, opacity: hi ? .95 : .4, 'pointer-events': 'none' })); }
      const cm = r.first + Math.floor((r.n - 1) / 2) * r.s, [x1, y1] = P(r.dir, r.s0, cm), [x2, y2] = P(r.dir, r.s1, cm);
      const hk = (e, x, y, sign) => { if (!e || e.t === 'none') return ''; const L = e.t === 'h180' ? 6 : 9;
        if (e.t === 'h180') return r.dir === 'x' ? ` M${x},${y} q${sign * 7},0 ${sign * 7},${-L} l${-sign * 4},0` : ` M${x},${y} q0,${sign * 7} ${-L},${sign * 7} l0,${-sign * 4}`;
        return r.dir === 'x' ? ` M${x},${y} L${x},${y + (layer === 'top' ? L : -L)}` : ` M${x},${y} L${x + (layer === 'top' ? L : -L)},${y}`; };
      const d = `M${x1},${y1} L${x2},${y2}` + hk(r.ends[0], x1, y1, -1) + hk(r.ends[1], x2, y2, 1);
      g.appendChild(E('path', { d, stroke: col, 'stroke-width': hi ? 5 : 3.2, fill: 'none', 'stroke-linejoin': 'round', 'data-grp': r.id, style: 'cursor:pointer' }));
      g.appendChild(E('path', { d: `M${x1},${y1} L${x2},${y2}`, stroke: 'transparent', 'stroke-width': 16, fill: 'none', 'data-grp': r.id, style: 'cursor:pointer' }));
      if (r.n > 1) { const ap = r.s0 + (r.s1 - r.s0) * .2, [rx1, ry1] = P(r.dir, ap, r.first), [rx2, ry2] = P(r.dir, ap, r.last);
        g.appendChild(E('line', { x1: rx1, y1: ry1, x2: rx2, y2: ry2, stroke: col, 'stroke-width': 1.2, 'pointer-events': 'none' }));
        [[rx1, ry1], [rx2, ry2]].forEach(([qx, qy]) => g.appendChild(E('circle', { cx: qx, cy: qy, r: 2.6, fill: col, 'pointer-events': 'none' }))); }
      const lab = `${r.isEd ? '✎ ' : ''}${r.n}-${r.bar}@${u.sp ? u.sp(r.s) : r.s} · ${(r.total / 1000).toFixed(2)} ม.${r.pcs > 1 ? ` (${r.pcs} ท่อน)` : ''}`;
      const tx = (x1 + x2) / 2, tyy = (y1 + y2) / 2;
      const t = E('text', { x: r.dir === 'x' ? tx : tx - 6, y: r.dir === 'x' ? tyy - 6 : tyy, 'font-size': 11, 'font-weight': 700, fill: r.isEd ? '#e67700' : col, 'text-anchor': 'middle', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', 'data-grp': r.id, style: 'cursor:pointer' }, lab);
      if (r.dir === 'y') t.setAttribute('transform', `rotate(-90 ${tx - 6} ${tyy})`);
      g.appendChild(t);
    });
    res.warns.forEach(w => { const s = w.seg, [mx, my] = s.o === 'h' ? W2S((s.a + s.b) / 2, s.c) : W2S(s.c, (s.a + s.b) / 2);
      if (layer !== 'top') return;
      g.appendChild(E('circle', { cx: mx, cy: my, r: 9, fill: '#fff3bf', stroke: '#f08c00', 'stroke-width': 2, 'pointer-events': 'none' }));
      g.appendChild(E('text', { x: mx, y: my + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: '#d9480f', 'pointer-events': 'none' }, '!'));
      g.appendChild(E('text', { x: mx + 12, y: my - 10, 'font-size': 10.5, 'font-weight': 700, fill: '#d9480f', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', 'pointer-events': 'none' }, w.text)); });
  };
})(window.BCL);
