window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  /* One mechanism: an answer is split into claims, and every claim is traced
     back to the retrieved top-4. A claim with no support can be a retrieval
     miss (the supporting chunk exists in the labelled corpus but was never
     retrieved) or a generation defect (the chunk is there, or nothing in the
     corpus says it). Every count on the figure is computed from the schematic
     constants below; nothing is typed in. */
  var DOCS = [
    { id: "A", name: "退款政策 §2.3", rank: 1, rel: true,
      gist: "已开箱商品，不影响二次销售可退。" },
    { id: "B", name: "耳机品类 FAQ", rank: 3, rel: true,
      gist: "卫生类商品开封后不支持无理由退货。" },
    { id: "C", name: "工单模板：开箱退款", rank: 0, rel: true,
      gist: "须在收货后 30 天内提交申请。" },
    { id: "D", name: "配送时效说明", rank: 2, rel: false, gist: "" },
    { id: "E", name: "会员积分规则", rank: 4, rel: false, gist: "" }
  ];

  var CLAIMS = [
    { t: "已开箱商品，不影响二次销售就能退。", doc: "A", layer: "ok" },
    { t: "必须在收货后 30 天内提交申请。", doc: "C", layer: "retr" },
    { t: "退货运费一律由平台承担。", doc: null, layer: "gen" },
    { t: "耳机开封后永远不能退，质量问题也不行。", doc: "B", layer: "gen" }
  ];

  /* Verdict copy for each claim: h/b/j/n for desktop (one line each),
     *m arrays for mobile (pre-broken lines). */
  var VERD = [
    { h: "主张 1 · 归因：生成层通过（片段原句直接支持）",
      hm: "主张 1 · 归因：忠实（有据）",
      b: "依据 A（rank 1，相关）原句：『已开箱商品，不影响二次销售可退。』",
      bm: ["依据 A（rank 1）原句：", "『已开箱商品，不影响二次销售可退。』"],
      j: "主张与 A 的原句一致，忠实度这关过了；但忠实只说明有据，正确性仍要外部事实核对。",
      jm: ["主张与原句一致，忠实度过关。", "忠实≠正确，还得外部核对。"],
      n: "下一步：检索不用动；把正确性核对交给人工或外部事实，别拿端到端总分当定位。",
      nm: "下一步：查正确性（图外判定）" },
    { h: "主张 2 · 归因：检索层（依据存在，却没进上下文）",
      hm: "主张 2 · 归因：检索层（漏召回）",
      b: "语料里的 C（工单模板：开箱退款）写着『须在收货后 30 天内提交申请』，top-4 没召回它。",
      bm: ["C 在语料里相关，但没进 top-4；", "『30 天内提交』不在上下文。"],
      j: "表面同样是无据：生成层拿不到这句原句，改 prompt 也补不出没被检索到的证据。",
      jm: ["生成层没有原句可对照，", "补 prompt 补不出没召回的片段。"],
      n: "下一步：修召回或调整 k，先看 recall@4 动没动，再谈生成侧。",
      nm: "下一步：修召回，先看 recall@4" },
    { h: "主张 3 · 归因：生成层（凭空主张，无引用）",
      hm: "主张 3 · 归因：生成层（无据）",
      b: "五个片段里没有任何一句讲运费；这条主张也没有引用任何片段。",
      bm: ["5 个片段没有一句讲运费，", "也没有任何引用。"],
      j: "和主张 2 表面一样无据，但 C 本来能支持主张 2—— 所以那条归检索，这条归生成。",
      jm: ["和主张 2 一样无据；但 C 本可", "支持主张 2：那条归检索。"],
      n: "下一步：删句或补检索；同时检查引用是否点得开。",
      nm: "下一步：删句或补检索" },
    { h: "主张 4 · 归因：生成层（片段在，主张被扩写）",
      hm: "主张 4 · 归因：生成层（说过头）",
      b: "B（rank 3，相关）原句只说『卫生类商品开封后不支持无理由退货』。",
      bm: ["B（rank 3）原句只说：", "『卫生类商品开封后不支持无理由退货』"],
      j: "答案把范围扩成『永远不能退』并加进『质量问题也不行』—— 证据在上下文里，是生成越过了原句。",
      jm: ["答案扩成『永远不能退』，", "还加了『质量问题也不行』。"],
      n: "下一步：收紧到片段原句，或拆句逐条改写后再评。",
      nm: "下一步：收紧到原句再评" }
  ];

  var BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";
  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)";

  var LM = {
    ok: { tag: "忠实", col: BP, dash: null },
    retr: { tag: "检索层", col: BROWN, dash: "5 4" },
    gen: { tag: "生成层", col: BROWN, dash: null }
  };

  /* ---- computed counts (all from the constants above) ---- */
  var TOT = CLAIMS.length, FAITH = 0, NRET = 0, NGEN = 0, i;
  for (i = 0; i < TOT; i++) {
    if (CLAIMS[i].layer === "ok") FAITH++;
    else if (CLAIMS[i].layer === "retr") NRET++;
    else NGEN++;
  }
  var REL = 0, HIT = 0, BEST = 0;
  for (i = 0; i < DOCS.length; i++) {
    if (!DOCS[i].rel) continue;
    REL++;
    if (DOCS[i].rank > 0) {
      HIT++;
      if (!BEST || DOCS[i].rank < BEST) BEST = DOCS[i].rank;
    }
  }
  var REC = HIT / REL;
  var MRR = 1 / BEST;

  function docById(id) {
    for (var n = 0; n < DOCS.length; n++) if (DOCS[n].id === id) return DOCS[n];
    return null;
  }

  /* approximate text width in view units */
  function tw(s, size) {
    var w = 0, n, ch;
    for (n = 0; n < s.length; n++) {
      ch = s.charAt(n);
      w += /[\x00-\x7f]/.test(ch) ? size * 0.55 : size;
    }
    return w;
  }

  /* greedy wrap; never leaves ，。』 at the head of a line,
     never splits an ASCII run such as "30" or "rank" */
  function wrap(s, maxW, size) {
    var out = [], cur = "", n, ch;
    function push() { if (cur) { out.push(cur); cur = ""; } }
    for (n = 0; n < s.length; n++) {
      ch = s.charAt(n);
      if (cur && tw(cur + ch, size) > maxW) {
        if (/^[，。、；：！？)」』]$/.test(ch)) { cur += ch; push(); continue; }
        var prev = cur.charAt(cur.length - 1);
        if (/[A-Za-z0-9]/.test(ch) && /[A-Za-z0-9]/.test(prev)) { cur += ch; continue; }
        push();
      }
      cur += ch;
    }
    push();
    return out;
  }

  var mob, W, H, L, svg, els, SEL = 1;

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function R(x, y, w, h, fill, fo, stroke, sw, dash) {
    var a = { x: x, y: y, width: Math.max(0.5, w), height: Math.max(0.5, h), fill: fill || "none" };
    if (fo != null) a["fill-opacity"] = fo;
    if (stroke) { a.stroke = stroke; a["stroke-width"] = sw || 1; }
    if (dash) a["stroke-dasharray"] = dash;
    var r = k.S("rect", a);
    svg.appendChild(r);
    return r;
  }

  function LN(x1, y1, x2, y2, stroke, sw, dash) {
    var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, "stroke-width": sw || 1 };
    if (dash) a["stroke-dasharray"] = dash;
    var l = k.S("line", a);
    svg.appendChild(l);
    return l;
  }

  function LAY(x, y, txt, size, extra) {
    return T(x, y, txt, size, extra);
  }

  function init() {
    mob = window.innerWidth <= 640;
    W = mob ? 360 : 720;

    L = mob ? {
      H: 570,
      yT1: 24, yT2: 43, tFs: 16,
      yS: 64, sFs: 11.5,
      cLab: 86, labFs: 11,
      cX: 12, cW: 336, cY: 94, cPitch: 48, cH: 44,
      cNumX: 23, cTextX: 36, cTextW: 230, tFs: 12, tY1: 18, tY2: 33,
      refX: 340, refFs: 10,
      dLab: 296, dLabFs: 11,
      dX: 12, dW: 336, dY: 304, dPitch: 24, dH: 22,
      dRankX: 22, dBadgeX: 32, dBadge: 15, dNameX: 54, dNameFs: 11.5,
      dTagX: 340, dTagFs: 10,
      ghostY: 408,
      stY: 440, stH: 116, stX: 12, stW: 336,
      stHeadX: 26, stHeadY: 20, stHeadFs: 12.5,
      stBodyX: 26, stBodyY: 38, stBodyLH: 17, stBodyFs: 11.2,
      stBodyMax: 5
    } : {
      H: 462,
      yT1: 27, yT2: 27, tFs: 17,
      yS: 49, sFs: 12.5,
      cLab: 70, labFs: 12,
      cX: 12, cW: 334, cY: 96, cPitch: 60, cH: 52,
      cNumX: 25, cTextX: 40, cTextW: 232, tFs: 12.4, tY1: 21, tY2: 38,
      refX: 342, refFs: 10.5,
      dLab: 70, dLabFs: 12,
      dX: 470, dW: 238, dY: 96, dPitch: 48, dH: 40,
      dRankX: 483, dBadgeX: 494, dBadge: 18, dNameX: 520, dNameFs: 12,
      dTagX: 700, dTagFs: 10.5,
      ghostY: 298,
      stY: 350, stH: 98, stX: 12, stW: 696,
      stHeadX: 30, stHeadY: 24, stHeadFs: 13.5,
      stBodyX: 30, stBodyY: 46, stBodyLH: 20, stBodyFs: 12,
      stBodyMax: 3
    };
    H = L.H;

    svg = k.svgBox("一条答案的四条主张，逐条对回检索到的 top-4，按层归因");
    svg.setAttribute("role", "group");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("aria-label",
      "答案拆成 " + TOT + " 条主张：主张 1 引片段 A（rank 1）被支持；主张 2 的依据 C 在相关语料里" +
      "却未被召回，归检索层；主张 3 无引用、语料也无对应句，归生成层；主张 4 引片段 B（rank 3）" +
      "但把话说过了头，归生成层。点选主张看依据与下一步。");

    els = { rows: [], links: [], docs: {}, strip: {} };
    build();
    k.show(svg);
    update();
  }

  function build() {
    var n;

    /* ---- headers ---- */
    LAY(12, L.yT1, mob ? "一条答案 " + TOT + " 条主张" : "一条答案 " + TOT + " 条主张：同样无据，归因不同",
      L.tFs, { fill: INK, "font-weight": 700 });
    if (mob) LAY(12, L.yT2, "同样无据，归因不同", L.tFs, { fill: INK, "font-weight": 700 });
    LAY(12, L.yS, mob ? "点一条主张：看依据在不在 top-4 里。"
      : "点一条主张（或 Tab 后按 Enter）：看它的依据在不在检索到的 top-4 里，再判断该修哪一段。",
      L.sFs, { fill: MUTE });

    /* ---- column labels ---- */
    LAY(12, L.cLab, mob ? "答案：" + TOT + " 条主张（点选）" : "答案：" + TOT + " 条可核验主张",
      L.labFs, { fill: INK, "font-weight": 600 });
    LAY(L.dX, L.dLab, mob ? "检索层：top-4 召回（k = 4 截断）" : "检索层：top-4 排序，k = 4 截断",
      L.labFs, { fill: INK, "font-weight": 600 });
    if (!mob) {
      LAY(L.dX, L.dLab + 16, "相关 " + REL + " 条 · 召回 " + HIT + " 条（recall@4 " +
        (REC * 100).toFixed(0) + "%）", 10.5, { fill: MUTE });
    }

    /* ---- claim rows ---- */
    for (n = 0; n < TOT; n++) {
      (function (idx) {
        var c = CLAIMS[idx], y = L.cY + idx * L.cPitch;
        var box = R(L.cX, y, L.cW, L.cH, "none", null, RULE, 1);
        var bar = R(L.cX, y, 3, L.cH, LM[c.layer].col, 1);
        var lines = wrap(c.t, L.cTextW, L.tFs), lt = [];
        if (lines.length > 2) lines = [lines[0], lines.slice(1).join("")];
        var ty1 = lines.length < 2 ? y + L.cH / 2 + 4.7 : y + L.tY1;
        var num = T(L.cNumX, ty1, String(idx + 1), 10.5,
          { "text-anchor": "middle", fill: MUTE });
        for (var q = 0; q < lines.length; q++) {
          lt.push(T(L.cTextX, q ? y + L.tY2 : ty1, lines[q], L.tFs, { fill: INK }));
        }
        var d = docById(c.doc);
        var rt = d ? (d.rank > 0 ? d.id + " · rank " + d.rank : d.id + " · 漏召回") : "无引用";
        var ref = T(L.refX, ty1, rt, L.refFs,
          { "text-anchor": "end", fill: d && d.rank > 0 ? MUTE : (d ? BROWN : MUTE) });
        els.rows.push({ i: idx, y: y, box: box, bar: bar, num: num, text: lt, ref: ref, hit: null });
      })(n);
    }

    /* ---- retrieval rows (rank order), then the missed chunk ---- */
    var order = [];
    for (n = 0; n < DOCS.length; n++) if (DOCS[n].rank > 0) order.push(DOCS[n]);
    order.sort(function (a, b) { return a.rank - b.rank; });

    function docRow(d, y, ghost) {
      var box = R(L.dX, y, L.dW, L.dH, ghost ? BROWN : "none", ghost ? 0.05 : null,
        ghost ? BROWN : (d.rel ? BP : RULE), ghost ? 1.1 : 1, ghost ? "5 4" : null);
      var bd = L.dBadge, by = y + (L.dH - bd) / 2;
      var badge = R(L.dBadgeX, by, bd, bd, d.rel && !ghost ? BP : "none", null,
        ghost ? BROWN : (d.rel ? BP : RULE), 1, ghost ? "3 3" : null);
      var letter = T(L.dBadgeX + bd / 2, by + bd * 0.72, d.id, ghost ? 10 : 10.5,
        { "text-anchor": "middle", fill: d.rel && !ghost ? "var(--bg)" : (ghost ? BROWN : MUTE),
          "font-weight": 700 });
      var nm = T(L.dNameX, y + L.dH / 2 + 4, d.name, L.dNameFs,
        { fill: ghost ? BROWN : (d.rel ? INK : MUTE) });
      var tag = T(L.dTagX, y + L.dH / 2 + 4,
        ghost ? "漏召回" : (d.rel ? "相关" : "无关"), L.dTagFs,
        { "text-anchor": "end", fill: ghost ? BROWN : (d.rel ? BP : MUTE) });
      els.docs[d.id] = { box: box, badge: badge, letter: letter, name: nm, tag: tag,
        cy: y + L.dH / 2, ghost: !!ghost };
    }

    for (n = 0; n < order.length; n++) docRow(order[n], L.dY + n * L.dPitch, false);
    docRow(docById("C"), L.ghostY, true);

    if (!mob) {
      LN(L.dX, L.ghostY - 8, L.dX + L.dW, L.ghostY - 8, MUTE, 1, "2 3").setAttribute("opacity", "0.55");
    }

    /* ---- claim → chunk links ---- */
    for (n = 0; n < TOT; n++) {
      (function (idx) {
        if (mob) return;   /* the phone layout links by labels, not by curves */
        var c = CLAIMS[idx], d = docById(c.doc);
        var sy = L.cY + idx * L.cPitch + L.cH / 2;
        if (!d) {
          var sx0 = L.cX + L.cW + 2;
          LN(sx0, sy, sx0 + 18, sy, MUTE, 1, "2 3").setAttribute("opacity", "0.75");
          LN(sx0 + 18, sy - 4, sx0 + 18, sy + 4, MUTE, 1).setAttribute("opacity", "0.75");
          return;
        }
        var col = LM[c.layer].col;
        var sx = L.cX + L.cW + 2, ex = L.dX - 3;
        var cx1 = sx + (ex - sx) * 0.42, cx2 = ex - (ex - sx) * 0.42;
        var dcy = els.docs[d.id].cy;
        var a = { d: "M" + sx + " " + sy + " C" + cx1 + " " + sy + " " + cx2 + " " + dcy +
          " " + ex + " " + dcy, fill: "none", stroke: col, "stroke-width": 1.3 };
        if (LM[c.layer].dash) a["stroke-dasharray"] = LM[c.layer].dash;
        var p = k.S("path", a);
        svg.appendChild(p);
        var dot = k.S("circle", { cx: ex + 1, cy: dcy, r: 2.8, fill: col });
        svg.appendChild(dot);
        els.links.push({ i: idx, path: p, dot: dot });
      })(n);
    }

    /* ---- verdict strip ---- */
    var st = els.strip;
    st.box = R(L.stX, L.stY, L.stW, L.stH, BROWN, 0.04, RULE, 1);
    st.bar = R(L.stX, L.stY, 4, L.stH, BROWN, 1);
    st.head = T(L.stHeadX, L.stY + L.stHeadY, "", L.stHeadFs, { fill: BROWN, "font-weight": 700 });
    st.body = [];
    for (n = 0; n < L.stBodyMax; n++) {
      st.body.push(T(L.stBodyX, L.stY + L.stBodyY + n * L.stBodyLH, "", L.stBodyFs, { fill: INK }));
    }

    /* ---- hit targets on top ---- */
    for (n = 0; n < TOT; n++) {
      (function (idx) {
        var r = els.rows[idx];
        var hit = k.S("rect", { x: L.cX, y: r.y, width: L.cW, height: L.cH, fill: "transparent" });
        hit.style.cursor = "pointer";
        hit.style.pointerEvents = "all";
        hit.setAttribute("tabindex", "0");
        hit.setAttribute("role", "button");
        hit.setAttribute("data-i", idx);
        hit.setAttribute("aria-label", labelFor(idx));
        hit.addEventListener("click", function () { SEL = idx; update(); });
        hit.addEventListener("focus", function () { SEL = idx; update(); });
        hit.addEventListener("keydown", function (e) {
          var key = e.key;
          if (key === "Enter" || key === " " || key === "Spacebar") {
            e.preventDefault(); SEL = idx; update(); return;
          }
          if (key === "ArrowDown" || key === "ArrowRight") {
            e.preventDefault(); SEL = (idx + 1) % TOT; focusRow(SEL); update(); return;
          }
          if (key === "ArrowUp" || key === "ArrowLeft") {
            e.preventDefault(); SEL = (idx + TOT - 1) % TOT; focusRow(SEL); update();
          }
        });
        r.hit = hit;
        svg.appendChild(hit);
      })(n);
    }
  }

  function labelFor(idx) {
    var c = CLAIMS[idx], d = docById(c.doc), v = VERD[idx];
    return "主张 " + (idx + 1) + "：" + c.t + " " +
      (d ? (d.rank > 0 ? "依据 " + d.id + "，rank " + d.rank + "。" : "依据 " + d.id + "，未召回。")
        : "无引用。") + "归因：" + v.hm.replace(/^.*归因：/, "");
  }

  function focusRow(idx) {
    if (els.rows[idx] && els.rows[idx].hit) els.rows[idx].hit.focus();
  }

  function update() {
    var n, c = CLAIMS[SEL], col = LM[c.layer].col;

    for (n = 0; n < els.rows.length; n++) {
      var r = els.rows[n], on = n === SEL, lcol = LM[CLAIMS[n].layer].col;
      r.bar.style.fill = lcol;
      r.box.style.stroke = on ? lcol : RULE;
      r.box.style.strokeWidth = on ? "1.7" : "1";
      r.box.style.fill = on ? "rgba(138,90,43,.06)" : "none";
      if (c.layer === "ok" && on) r.box.style.fill = "var(--blueprint-tint)";
      r.num.style.fill = on ? lcol : MUTE;
      r.ref.style.fill = on ? lcol : (docById(CLAIMS[n].doc) && docById(CLAIMS[n].doc).rank > 0 ? MUTE : (CLAIMS[n].doc ? BROWN : MUTE));
      if (r.hit) r.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    for (n = 0; n < els.links.length; n++) {
      var lk = els.links[n], lon = lk.i === SEL, lcol2 = LM[CLAIMS[lk.i].layer].col;
      lk.path.style.stroke = lcol2;
      lk.path.style.strokeWidth = lon ? "2" : "1.2";
      lk.path.style.opacity = lon ? "1" : "0.32";
      lk.dot.style.fill = lcol2;
      lk.dot.style.opacity = lon ? "1" : "0.4";
    }

    var ids = {};
    if (c.doc) ids[c.doc] = true;
    for (n = 0; n < DOCS.length; n++) {
      var d = DOCS[n], dr = els.docs[d.id];
      if (!dr) continue;
      var uses = !!ids[d.id];
      if (dr.ghost) {
        dr.box.style.fillOpacity = uses ? "0.12" : "0.05";
        dr.box.style.strokeWidth = uses ? "1.8" : "1.1";
        dr.badge.style.strokeWidth = uses ? "1.6" : "1";
        dr.name.style.fill = BROWN;
      } else {
        dr.box.style.fillOpacity = uses ? "1" : "0";
        dr.box.style.fill = d.rel ? "var(--blueprint-tint)" : "rgba(26,26,26,.05)";
        dr.box.style.stroke = uses ? (d.rel ? BP : INK) : (d.rel ? BP : RULE);
        dr.box.style.strokeWidth = uses ? "1.8" : "1";
      }
    }

    /* verdict strip */
    var st = els.strip, v = VERD[SEL];
    st.box.style.fill = col;
    st.box.style.fillOpacity = "0.045";
    st.box.style.stroke = col;
    st.box.style.strokeWidth = "1";
    st.bar.style.fill = col;
    st.head.style.fill = col;
    st.head.textContent = mob ? v.hm : v.h;

    var body;
    if (mob) {
      body = v.bm.concat(v.jm, [v.nm]);
    } else {
      body = [v.b, v.j, v.n];
    }
    for (n = 0; n < st.body.length; n++) {
      if (n < body.length) {
        st.body[n].textContent = body[n];
        st.body[n].setAttribute("display", "");
      } else {
        st.body[n].textContent = "";
        st.body[n].setAttribute("display", "none");
      }
    }

    k.clearStats();
    k.addStat("主张", TOT + " 条");
    k.addStat("忠实", FAITH + "/" + TOT + "（" + (FAITH / TOT * 100).toFixed(0) + "%）");
    k.addStat("归因", "检索层 " + NRET + " · 生成层 " + NGEN);
    k.addStat("recall@4", HIT + "/" + REL + "（" + (REC * 100).toFixed(0) + "%）");
    k.addStat("选中", "主张 " + (SEL + 1) + " · " + LM[c.layer].tag);
  }

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点一条主张（Tab 后按 Enter）：看它的依据在不在 top-4 里，再判断该修检索还是修生成。";
  k.note.textContent = "整张图是一份示意标注，不是真实语料或真实政策：" + CLAIMS.length + " 条主张、" +
    DOCS.length + " 个片段（" + REL + " 条相关，top-4 召回 " + HIT + " 条）都是设定；忠实度 " +
    FAITH + "/" + TOT + "、recall@4 " + HIT + "/" + REL +
    "（" + (REC * 100).toFixed(0) + "%）、MRR " + MRR.toFixed(2) + "（首个相关在 rank " + BEST +
    "）与归因计数都由这些设定算出。端到端分数不在这张图里，因为它只给一个总分，分不出这两层。";

  init();

  window.addEventListener("resize", function () {
    var m = window.innerWidth <= 640;
    if (m !== mob) init();
  });
};
