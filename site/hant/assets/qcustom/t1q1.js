window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q1"] = function (k) {
  "use strict";

  k.ctrls.innerHTML = "";

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點任一請求條，或按 Tab + Enter：看同一請求在兩種批處理下的完成步；長度是示意常量。";
  k.note.textContent = "示意常量：長度 A–H = 12/3/7/2/9/2/5/3 token，4 個槽位（每步 4 token 預算），8 條請求都在第 0 步前到達。靜態批按 4 條一批：批 1 12 步、批 2 9 步，共 21 步收尾；連續批每步補空槽，12 步收尾。有效槽位 43/84 = 51% → 43/48 = 90%，都由這些常量算出。A 是最長請求，兩邊都在第 12 步完成：收益來自槽位利用率，不是單條變快。";

  var CAP = 4;
  var ORDER = ["A", "B", "C", "D", "E", "F", "G", "H"];
  var LEN = { A: 12, B: 3, C: 7, D: 2, E: 9, F: 2, G: 5, H: 3 };

  var valid = 0, i;
  for (i = 0; i < ORDER.length; i++) valid += LEN[ORDER[i]];

  /* static batching: groups of CAP requests, each group runs to its longest */
  var STATIC = {}, BATCHES = [], cursor = 0;
  for (var b0 = 0; b0 < ORDER.length; b0 += CAP) {
    var ids = ORDER.slice(b0, b0 + CAP);
    var dur = 0;
    ids.forEach(function (id) { if (LEN[id] > dur) dur = LEN[id]; });
    ids.forEach(function (id, slot) {
      STATIC[id] = { slot: slot, start: cursor, end: cursor + dur, len: LEN[id] };
    });
    BATCHES.push({ start: cursor, end: cursor + dur });
    cursor += dur;
  }
  var STATIC_END = cursor;

  /* continuous batching: refill a freed slot at the next decode step */
  var CONT = {}, CSEGS = [], CONT_END = 0;
  (function () {
    var slots = [], waiting = ORDER.slice(), t = 0, guard = 0, j;
    for (j = 0; j < CAP; j++) slots.push(null);
    function anyActive() {
      return waiting.length > 0 || slots.some(function (s) { return s !== null; });
    }
    while (anyActive() && guard++ < 400) {
      for (j = 0; j < CAP; j++) {
        if (!slots[j] && waiting.length) {
          var id = waiting.shift();
          slots[j] = { end: t + LEN[id] };
          var seg = { id: id, slot: j, start: t, end: t + LEN[id] };
          CONT[id] = seg;
          CSEGS.push(seg);
        }
      }
      for (j = 0; j < CAP; j++) {
        if (slots[j] && slots[j].end === t + 1) slots[j] = null;
      }
      t++;
    }
    CONT_END = t;
  })();

  /* empty slot stretches in the continuous panel */
  var CGAPS = [];
  (function () {
    for (var s = 0; s < CAP; s++) {
      var segs = CSEGS.filter(function (g) { return g.slot === s; })
        .sort(function (a, b) { return a.start - b.start; });
      var prev = 0;
      segs.forEach(function (g) {
        if (g.start > prev) CGAPS.push({ slot: s, start: prev, end: g.start });
        prev = g.end;
      });
      if (CONT_END > prev) CGAPS.push({ slot: s, start: prev, end: CONT_END });
    }
  })();

  var selected = "B";
  var mob = window.innerWidth <= 640;
  var focusables = [];
  var parts = {};

  ORDER.forEach(function (id) {
    parts[id] = { acts: [], hatches: [], texts: [], outlines: [], hits: [] };
  });

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function rect(x, y, w, h, fill, extra) {
    var a = { x: x, y: y, width: Math.max(0.6, w), height: Math.max(0.6, h) };
    if (extra) Object.keys(extra).forEach(function (key) { a[key] = extra[key]; });
    var r = k.S("rect", a);
    if (fill) {
      if (String(fill).indexOf("url(") === 0) r.setAttribute("fill", fill);
      else r.style.fill = fill;
    }
    return r;
  }

  function hline(x1, y1, x2, y2, color, w, dash, opacity) {
    var l = k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, "stroke-width": w == null ? 1 : w });
    l.style.stroke = color;
    if (dash) l.setAttribute("stroke-dasharray", dash);
    if (opacity != null) l.style.opacity = opacity;
    return l;
  }

  function fmtPct(v) { return Math.round(v * 100) + "%"; }

  function hitLabel(id, which) {
    var s = STATIC[id], c = CONT[id];
    if (which === "static") {
      return "請求 " + id + "，長度 " + LEN[id] + " token：靜態批第 " + s.end + " 步回收。按 Enter 或空格對比連續批。";
    }
    return "請求 " + id + "，長度 " + LEN[id] + " token：連續批第 " + c.end + " 步完成。按 Enter 或空格對比靜態批。";
  }

  function select(id) {
    selected = id;
    ORDER.forEach(function (rid) {
      var p = parts[rid];
      var on = rid === id;
      p.acts.forEach(function (r) { r.style.fillOpacity = on ? 0.95 : 0.5; });
      p.hatches.forEach(function (r) { r.style.opacity = on ? 1 : 0.7; });
      p.texts.forEach(function (t) { t.style.opacity = on ? 1 : 0.82; });
      p.outlines.forEach(function (o) { o.style.strokeOpacity = on ? 1 : 0; });
      p.hits.forEach(function (h) { h.setAttribute("aria-pressed", on ? "true" : "false"); });
    });
    var st = STATIC[id].end, ct = CONT[id].end;
    k.clearStats();
    k.addStat("選中", id + " · " + LEN[id] + " tokens");
    k.addStat("靜態批迴收", "第 " + st + " 步");
    k.addStat("連續批完成", "第 " + ct + " 步");
    k.addStat("少等", (st - ct) + " 步");
    k.addStat("有效槽位", fmtPct(valid / (STATIC_END * CAP)) + " → " + fmtPct(valid / (CONT_END * CAP)));
  }

  function bindHit(hit, id) {
    hit.style.cursor = "pointer";
    hit.addEventListener("click", function () { select(id); });
    hit.addEventListener("focus", function () { select(id); });
    hit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        select(id);
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var idx = focusables.indexOf(hit);
        if (idx < 0) return;
        var dir = e.key === "ArrowRight" ? 1 : -1;
        for (var step = 1; step <= focusables.length; step++) {
          var nxt = focusables[(idx + dir * step + focusables.length * 4) % focusables.length];
          if (nxt && nxt !== hit) {
            nxt.focus();
            var nid = nxt.getAttribute("data-req");
            if (nid) select(nid);
            break;
          }
        }
      }
    });
  }

  function makeHit(x, w, id, which, rowTop, h) {
    var hit = k.S("rect", {
      x: x, y: rowTop, width: Math.max(2, w), height: h,
      fill: "none", "pointer-events": "all",
      tabindex: "0", role: "button", "aria-pressed": "false",
      "data-req": id, "data-panel": which
    });
    hit.setAttribute("aria-label", hitLabel(id, which));
    bindHit(hit, id);
    focusables.push(hit);
    parts[id].hits.push(hit);
    return hit;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 324 : 366;
    var x0 = mob ? 42 : 58;
    var x1 = mob ? 352 : 704;
    var rowH = mob ? 18 : 22;
    var barH = mob ? 14 : 18;
    var rulerY = mob ? 56 : 64;
    var gA = mob ? 102 : 110;
    var keyAY = mob ? 190 : 214;
    var headB = mob ? 216 : 242;
    var gB = mob ? 224 : 250;
    var keyBY = mob ? 312 : 354;

    var span = STATIC_END;
    var dx = (x1 - x0) / span;
    function X(t) { return x0 + t * dx; }

    focusables = [];
    ORDER.forEach(function (id) {
      parts[id] = { acts: [], hatches: [], texts: [], outlines: [], hits: [] };
    });

    var svg = k.svgBox("靜態批與連續批：同一組請求的槽位時間線");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");

    /* hatched fill = a slot still occupied after its request hit EOS */
    var defs = k.S("defs", {});
    var pat = k.S("pattern", { id: "qcv-t1q1-hatch", width: 6, height: 6, patternUnits: "userSpaceOnUse" });
    var patBg = rect(0, 0, 6, 6, "var(--lab-brown-1, #8a5a2b)");
    patBg.style.fillOpacity = 0.12;
    var patLn = hline(0, 6, 6, 0, "var(--lab-brown-1, #8a5a2b)", 1, null, 0.55);
    pat.appendChild(patBg);
    pat.appendChild(patLn);
    defs.appendChild(pat);
    svg.appendChild(defs);

    svg.appendChild(T(8, mob ? 20 : 24, "同一組 8 條請求：靜態 " + STATIC_END + " 步 → 連續 " + CONT_END + " 步",
      mob ? 16 : 18, { fill: "var(--ink)", "font-weight": 700 }));

    /* one shared decode-step ruler for both panels */
    svg.appendChild(hline(x0, rulerY, x1, rulerY, "var(--rule-soft)", 1));
    svg.appendChild(T(x1, rulerY - 6, "decode 步", 10.5, { fill: "var(--ink-mute)", "text-anchor": "end" }));
    for (var tt = 0; tt <= STATIC_END; tt += 3) {
      var tx = X(tt);
      svg.appendChild(hline(tx, rulerY, tx, rulerY + 4, "var(--rule-soft)", 1));
      svg.appendChild(T(tx, rulerY + 16, String(tt), 10.5, { fill: "var(--ink-mute)", "text-anchor": "middle" }));
    }

    /* ---- static batch panel ---- */
    svg.appendChild(T(8, mob ? 94 : 102, "靜態批：4 條一批，整批等最長的一條", mob ? 12.5 : 13,
      { fill: "var(--ink)", "font-weight": 700 }));

    [0, 1, 2, 3].forEach(function (slot) {
      var rowTop = gA + slot * rowH;
      if (slot % 2 === 0) {
        var band = rect(x0, rowTop, x1 - x0, rowH, "var(--bg-surface)");
        band.style.fillOpacity = 0.45;
        band.style.pointerEvents = "none";
        svg.appendChild(band);
      }
      svg.appendChild(hline(x0, rowTop + rowH, x1, rowTop + rowH, "var(--rule-soft)", 1));
      svg.appendChild(T(6, rowTop + rowH / 2 + 4, "槽" + slot, 10.5, { fill: "var(--ink-mute)" }));
    });

    for (var t2 = 3; t2 < STATIC_END; t2 += 3) {
      var gx = X(t2);
      svg.appendChild(hline(gx, gA, gx, gA + 4 * rowH, "var(--rule-soft)", 1, null, 0.4));
    }
    svg.appendChild(hline(X(BATCHES[0].end), gA, X(BATCHES[0].end), gA + 4 * rowH, "var(--ink-mute)", 1, "4 3", 0.55));

    ORDER.forEach(function (id) {
      var s = STATIC[id];
      var rowTop = gA + s.slot * rowH;
      var barY = rowTop + (rowH - barH) / 2;
      var xa = X(s.start), xm = X(s.start + s.len), xe = X(s.end);

      var ar = rect(xa + 0.75, barY, xm - xa - 1.5, barH, "var(--blueprint)", { rx: 2 });
      ar.style.fillOpacity = 0.92;
      svg.appendChild(ar);
      parts[id].acts.push(ar);

      if (xm < xe - 0.5) {
        var hr = rect(xm + 0.75, barY, xe - xm - 1.5, barH, "url(#qcv-t1q1-hatch)", { rx: 2 });
        hr.style.stroke = "var(--lab-brown-1, #8a5a2b)";
        hr.style.strokeOpacity = 0.35;
        hr.style.strokeWidth = 1;
        svg.appendChild(hr);
        parts[id].hatches.push(hr);
      }

      var lt = T((xa + xm) / 2, barY + barH / 2 + 4, id, mob ? 11 : 11.5,
        { fill: "var(--bg)", "font-weight": 700, "text-anchor": "middle" });
      svg.appendChild(lt);
      parts[id].texts.push(lt);

      var ol = rect(xa, barY - 1.6, xe - xa, barH + 3.2, "none", { rx: 2 });
      ol.style.stroke = "var(--ink)";
      ol.style.strokeWidth = 1.6;
      ol.style.strokeOpacity = 0;
      ol.style.pointerEvents = "none";
      svg.appendChild(ol);
      parts[id].outlines.push(ol);

      svg.appendChild(makeHit(xa, xe - xa, id, "static", rowTop, rowH - 1));
    });

    /* the pointed annotation: D's slot stays busy long after D ended */
    var d = STATIC["D"];
    var dRow = gA + d.slot * rowH + (rowH - barH) / 2;
    var hatchMid = (X(d.start + d.len) + X(d.end)) / 2;
    svg.appendChild(T(hatchMid, dRow + barH / 2 + 4, "空轉 " + (d.end - d.start - d.len) + " 步", mob ? 11 : 11.5,
      { fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 600, "text-anchor": "middle" }));

    var sw = rect(8, keyAY - 8, 13, 8, "url(#qcv-t1q1-hatch)", { rx: 1 });
    sw.style.stroke = "var(--lab-brown-1, #8a5a2b)";
    sw.style.strokeOpacity = 0.4;
    svg.appendChild(sw);
    svg.appendChild(T(26, keyAY, "空轉：padding 仍佔算力", 11, { fill: "var(--ink-mute)" }));
    var b1 = BATCHES[0].end - BATCHES[0].start;
    var b2 = BATCHES[1] ? BATCHES[1].end - BATCHES[1].start : 0;
    svg.appendChild(T(x1, keyAY, b1 + " + " + b2 + " = " + STATIC_END + " 步", 11,
      { fill: "var(--ink)", "text-anchor": "end", "font-weight": 600 }));

    /* ---- continuous batch panel ---- */
    svg.appendChild(T(8, headB, "連續批：誰跑完誰退出，空槽立刻補位", mob ? 12.5 : 13,
      { fill: "var(--ink)", "font-weight": 700 }));

    var cEnd = X(CONT_END);
    [0, 1, 2, 3].forEach(function (slot) {
      var rowTop = gB + slot * rowH;
      if (slot % 2 === 0) {
        var band = rect(x0, rowTop, cEnd - x0, rowH, "var(--bg-surface)");
        band.style.fillOpacity = 0.45;
        band.style.pointerEvents = "none";
        svg.appendChild(band);
      }
      svg.appendChild(hline(x0, rowTop + rowH, cEnd, rowTop + rowH, "var(--rule-soft)", 1));
      svg.appendChild(T(6, rowTop + rowH / 2 + 4, "槽" + slot, 10.5, { fill: "var(--ink-mute)" }));
    });

    for (var t3 = 3; t3 < CONT_END; t3 += 3) {
      var gx2 = X(t3);
      svg.appendChild(hline(gx2, gB, gx2, gB + 4 * rowH, "var(--rule-soft)", 1, null, 0.4));
    }

    CGAPS.forEach(function (gap) {
      var rowTop = gB + gap.slot * rowH;
      var barY = rowTop + (rowH - barH) / 2;
      var er = rect(X(gap.start) + 0.75, barY, X(gap.end) - X(gap.start) - 1.5, barH, "none", { rx: 2 });
      er.style.stroke = "var(--rule-soft)";
      er.style.strokeWidth = 1;
      er.setAttribute("stroke-dasharray", "2 3");
      er.style.pointerEvents = "none";
      svg.appendChild(er);
    });

    CSEGS.forEach(function (seg) {
      var rowTop = gB + seg.slot * rowH;
      var barY = rowTop + (rowH - barH) / 2;
      var xa = X(seg.start), xe = X(seg.end);

      var ar = rect(xa + 0.75, barY, xe - xa - 1.5, barH, "var(--blueprint)", { rx: 2 });
      ar.style.fillOpacity = 0.92;
      svg.appendChild(ar);
      parts[seg.id].acts.push(ar);

      if (xe - xa >= 18) {
        var lt = T((xa + xe) / 2, barY + barH / 2 + 4, seg.id, mob ? 11 : 11.5,
          { fill: "var(--bg)", "font-weight": 700, "text-anchor": "middle" });
        svg.appendChild(lt);
        parts[seg.id].texts.push(lt);
      }

      var ol = rect(xa, barY - 1.6, xe - xa, barH + 3.2, "none", { rx: 2 });
      ol.style.stroke = "var(--ink)";
      ol.style.strokeWidth = 1.6;
      ol.style.strokeOpacity = 0;
      ol.style.pointerEvents = "none";
      svg.appendChild(ol);
      parts[seg.id].outlines.push(ol);

      svg.appendChild(makeHit(xa + 0.5, xe - xa - 1, seg.id, "cont", rowTop, rowH - 1));
    });

    /* ghost of where the static batch is still running */
    var refX = X(STATIC_END);
    svg.appendChild(hline(refX, gB, refX, gB + 4 * rowH, "var(--ink-mute)", 1, "3 4", 0.45));
    if (refX - cEnd > 56) {
      svg.appendChild(T(refX - 4, gB + 2 * rowH + 4, "靜態批收尾", 10.5,
        { fill: "var(--ink-mute)", "text-anchor": "end" }));
    }

    var dashSw = rect(8, keyBY - 8, 13, 8, "none", { rx: 1 });
    dashSw.style.stroke = "var(--rule-soft)";
    dashSw.style.strokeWidth = 1;
    dashSw.setAttribute("stroke-dasharray", "2 2");
    svg.appendChild(dashSw);
    svg.appendChild(T(26, keyBY, "空槽：佇列已空", 11, { fill: "var(--ink-mute)" }));
    svg.appendChild(T(x1, keyBY, CONT_END + " 步收尾", 11,
      { fill: "var(--ink)", "text-anchor": "end", "font-weight": 600 }));

    k.show(svg);
    select(selected);
    k.host.__t1q1Mob = mob;
    k.host.__t1q1Draw = draw;
  }

  draw();

  if (!k.host.__t1q1Resize) {
    k.host.__t1q1Resize = true;
    var onResize = function () {
      var nowMob = window.innerWidth <= 640;
      if (nowMob !== k.host.__t1q1Mob && k.host.__t1q1Draw) k.host.__t1q1Draw();
    };
    window.addEventListener("resize", onResize);
    if (window.matchMedia) {
      var mq = window.matchMedia("(max-width: 640px)");
      if (mq.addEventListener) mq.addEventListener("change", onResize);
      else if (mq.addListener) mq.addListener(onResize);
      k.host.__t1q1MQ = mq;
    }
  }
};
