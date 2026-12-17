window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q0"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  var subEl = k.host.querySelector(".qviz-sub");
  if (subEl) subEl.textContent = "點節點：ACL 在入庫時寫入，在檢索前把越權請求擋下。";

  var mob = (window.innerWidth || 1280) <= 640;
  var W = mob ? 360 : 720;
  var H = mob ? 480 : 430;
  var sel = "gate";
  var RED = "var(--wrong, #b0344d)";
  var BLUE = "var(--blueprint)";
  var parts = [];

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }
  function R(x, y, w, h, stroke, fill, sw, rx) {
    var r = k.S("rect", { x: x, y: y, width: w, height: h, rx: rx == null ? 2 : rx, "stroke-width": sw == null ? 1 : sw });
    r.style.stroke = stroke || "none";
    r.style.fill = fill || "none";
    return r;
  }
  function L(x1, y1, x2, y2, color, sw, dash, marker) {
    var l = k.S("line", { x1: x1, y1: y1, x2: x2, y2: y2, "stroke-width": sw == null ? 1 : sw, "stroke-linecap": "round" });
    l.style.stroke = color || "var(--ink-mute)";
    if (dash) l.setAttribute("stroke-dasharray", dash);
    if (marker) l.setAttribute("marker-end", "url(#" + marker + ")");
    return l;
  }
  function C(x, y, r, color) {
    var c = k.S("circle", { cx: x, cy: y, r: r });
    c.style.fill = color;
    return c;
  }
  function mkMarker(id, color) {
    var m = k.S("marker", { id: id, markerWidth: 7, markerHeight: 7, refX: 6, refY: 3.5, orient: "auto" });
    var p = k.S("path", { d: "M0,0 L7,3.5 L0,7 Z" });
    p.style.fill = color;
    m.appendChild(p);
    return m;
  }
  function estW(s, size) {
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 128) w += size * (c === 32 ? 0.32 : 0.56);
      else w += size * 0.98;
    }
    return w;
  }

  var ING = mob ? [
    { id: "connector", x: 10, y: 108, w: 154, h: 52, main: "檔案連接器 + ACL", sub: "tenant / group / class", aria: "檔案連接器 + ACL：讀取檔案正文與 ACL 中繼資料" },
    { id: "chunk", x: 10, y: 174, w: 154, h: 52, main: "解析 / 切塊", sub: "chunk 繼承檔案 ACL", aria: "解析 / 切塊：chunk 繼承檔案 ACL" },
    { id: "index", x: 10, y: 240, w: 154, h: 52, main: "索引：向量 + BM25", sub: "ACL 欄位一起寫入", aria: "索引：向量 + BM25，ACL 欄位一起寫入" },
    { id: "shards", x: 10, y: 306, w: 154, h: 52, main: "租戶 × 分類分片", sub: "查詢只掃此分片", aria: "租戶 × 分類分片：查詢只掃獲準分片" }
  ] : [
    { id: "connector", x: 14, y: 106, w: 152, h: 56, main: "檔案連接器 + ACL", sub: "tenant / group / class", aria: "檔案連接器 + ACL：讀取檔案正文與 ACL 中繼資料" },
    { id: "chunk", x: 192, y: 106, w: 152, h: 56, main: "解析 / 切塊", sub: "chunk 繼承檔案 ACL", aria: "解析 / 切塊：chunk 繼承檔案 ACL" },
    { id: "index", x: 370, y: 106, w: 152, h: 56, main: "索引：向量 + BM25", sub: "ACL 欄位一起寫入", aria: "索引：向量 + BM25，ACL 欄位一起寫入" },
    { id: "shards", x: 548, y: 106, w: 152, h: 56, main: "租戶 × 分類分片", sub: "查詢只掃此分片", aria: "租戶 × 分類分片：查詢只掃獲準分片" }
  ];
  var GATE = mob
    ? { id: "gate", x: 196, y: 176, w: 154, h: 86, gate: true, labelY: 194, keyYs: [212, 229], keys: ["tenant_id · group_ids", "classification"], keySize: 11, main: "ACL 閘門", aria: "ACL 閘門：檢索前比對 tenant_id、group_ids、classification，越權請求在此擋下" }
    : { id: "gate", x: 196, y: 228, w: 104, h: 108, gate: true, labelY: 252, keyYs: [273, 289, 305], keys: ["tenant_id", "group_ids", "classification"], keySize: 10.5, main: "ACL 閘門", aria: "ACL 閘門：檢索前比對 tenant_id、group_ids、classification，越權請求在此擋下" };
  var QRY = mob ? [
    { id: "rewrite", x: 196, y: 108, w: 154, h: 52, main: "查詢改寫", sub: "tenant_id / group_ids", aria: "查詢改寫：帶上 tenant_id 與 group_ids" },
    GATE,
    { id: "retrieve", x: 196, y: 278, w: 154, h: 52, main: "混合檢索 + 重排", sub: "只掃獲準分片", aria: "混合檢索 + 重排：只在獲準分片內檢索" },
    { id: "answer", x: 196, y: 346, w: 154, h: 52, main: "答案 + 引用", sub: "引用指向獲準 chunk", aria: "答案 + 引用：引用只指向獲準 chunk" }
  ] : [
    { id: "rewrite", x: 14, y: 252, w: 140, h: 56, main: "查詢改寫", sub: "tenant_id / group_ids", aria: "查詢改寫：帶上 tenant_id 與 group_ids" },
    GATE,
    { id: "retrieve", x: 318, y: 252, w: 164, h: 56, main: "混合檢索 + 重排", sub: "只掃獲準分片", aria: "混合檢索 + 重排：只在獲準分片內檢索" },
    { id: "answer", x: 520, y: 252, w: 180, h: 56, main: "答案 + 引用", sub: "引用只指向獲準 chunk", aria: "答案 + 引用：引用只指向獲準 chunk" }
  ];

  var META = {
    connector: ["檔案連接器 + ACL", "入庫", "寫入時抽 tenant_id、group_ids、classification"],
    chunk: ["解析 / 切塊", "入庫", "chunk 繼承父檔案 ACL，不另開權限"],
    index: ["索引：向量 + BM25", "入庫", "ACL 欄位與向量、倒排一起落盤"],
    shards: ["租戶 × 分類分片", "入庫", "分片即 ACL 邊界，查詢只掃獲準片"],
    rewrite: ["查詢改寫", "檢索前", "附上請求者 tenant_id 與 group_ids"],
    gate: ["ACL 閘門", "檢索前", "三鍵比對：tenant_id / group_ids / classification"],
    retrieve: ["混合檢索 + 重排", "檢索", "只在獲準分片內 hybrid + rerank"],
    answer: ["答案 + 引用", "生成", "引用只落在獲準 chunk"]
  };

  function stats(id) {
    var m = META[id];
    k.clearStats();
    k.addStat("已選", m[0]);
    k.addStat("時機", m[1]);
    k.addStat("ACL", m[2]);
    k.addStat("規模", "1,000 萬檔案（題目）");
  }

  function apply() {
    parts.forEach(function (p) {
      var on = p.id === sel;
      if (p.id === "gate") {
        p.rect.style.fill = on ? BLUE : "var(--bg-surface)";
        p.rect.style.stroke = BLUE;
        p.rect.setAttribute("stroke-width", on ? 1.8 : 1.4);
        p.label.style.fill = on ? "#fff" : BLUE;
        p.keys.forEach(function (t) { t.style.fill = on ? "#fff" : "var(--ink-mute)"; });
      } else {
        p.rect.style.fill = on ? BLUE : "var(--bg)";
        p.rect.style.stroke = on ? BLUE : "var(--rule-soft)";
        p.rect.setAttribute("stroke-width", on ? 1.7 : 1);
        p.t1.style.fill = on ? "#fff" : "var(--ink)";
        p.t2.style.fill = on ? "rgba(255,255,255,.84)" : "var(--ink-mute)";
      }
      var g = p.g;
      if (g) g.setAttribute("aria-pressed", on ? "true" : "false");
    });
    stats(sel);
  }
  function select(id) {
    sel = id;
    apply();
  }

  function draw() {
    var defs = k.S("defs", {});
    defs.appendChild(mkMarker("t8q0-ink", "var(--ink-mute)"));
    defs.appendChild(mkMarker("t8q0-red", RED));
    var svg = k.S("svg", { viewBox: "0 0 " + W + " " + H, role: "group", "aria-label": "企業 RAG：入庫與查詢兩條管道，ACL 閘門在檢索前過濾" });
    var st = k.S("title");
    st.textContent = "企業 RAG：入庫與查詢兩條管道，ACL 閘門在檢索前過濾";
    svg.appendChild(st);
    svg.appendChild(defs);

    /* header */
    if (mob) {
      svg.appendChild(T(12, 22, "企業 RAG：兩條管道、一道閘門", 16, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(12, 42, "越權請求不進候選集", 12, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(12, 60, "入庫寫 ACL；查詢先過閘門再檢索。", 10.5, { fill: "var(--ink-mute)" }));
    } else {
      svg.appendChild(T(14, 26, "企業 RAG：兩條管道、一道閘門，越權請求不進候選集", 18, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(14, 45, "入庫：檔案連 ACL 一起寫進分片；查詢：先過閘門，再混合檢索。", 11, { fill: "var(--ink-mute)" }));
    }

    /* lane labels */
    var tagY = mob ? 84 : 80;
    var descY = mob ? 100 : 96;
    svg.appendChild(T(14, tagY, "入庫 INGEST", 11.5, { fill: BLUE, "font-weight": 700 }));
    svg.appendChild(T(14, descY, mob ? "檔案 + ACL 一起進索引" : "離線：檔案與 ACL 一起進索引", 11, { fill: "var(--ink-mute)" }));
    svg.appendChild(T(mob ? 196 : 14, mob ? 84 : 222, "查詢 QUERY", 11.5, { fill: BLUE, "font-weight": 700 }));
    svg.appendChild(T(mob ? 196 : 14, mob ? 102 : 238, mob ? "每請求先過閘門" : "線上：每個請求先過閘門", 11, { fill: "var(--ink-mute)" }));

    /* shared shard store -> retrieval scope (desktop only; mobile uses sub-labels) */
    if (!mob) {
      svg.appendChild(L(624, 162, 624, 186, "var(--rule-strong)", 1.1, "4 3"));
      svg.appendChild(L(624, 186, 400, 186, "var(--rule-strong)", 1.1, "4 3"));
      svg.appendChild(L(400, 186, 400, 250, "var(--rule-strong)", 1.1, "4 3", "t8q0-ink"));
      svg.appendChild(T(509, 180, "分片邊界即檢索範圍", 10.5, { "text-anchor": "middle", fill: "var(--ink-mute)" }));
    }

    /* arrows */
    if (mob) {
      ING.forEach(function (nd, i) {
        if (i === ING.length - 1) return;
        var nx = ING[i + 1];
        svg.appendChild(L(87, nd.y + nd.h + 2, 87, nx.y - 4, "var(--ink-mute)", 1, null, "t8q0-ink"));
      });
      var rw = QRY[0], rt = QRY[2], an = QRY[3];
      svg.appendChild(L(214, rw.y + rw.h + 2, 214, GATE.y - 4, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
      svg.appendChild(L(214, GATE.y + GATE.h + 2, 214, rt.y - 4, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
      svg.appendChild(L(214, rt.y + rt.h + 2, 214, an.y - 4, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
    } else {
      ING.forEach(function (nd, i) {
        if (i === ING.length - 1) return;
        var nx = ING[i + 1];
        svg.appendChild(L(nd.x + nd.w + 2, nd.y + nd.h / 2, nx.x - 4, nx.y + nx.h / 2, "var(--ink-mute)", 1, null, "t8q0-ink"));
      });
      var rw2 = QRY[0], rt2 = QRY[2], an2 = QRY[3];
      svg.appendChild(L(rw2.x + rw2.w + 2, 280, GATE.x - 4, 280, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
      svg.appendChild(L(GATE.x + GATE.w + 2, 280, rt2.x - 4, 280, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
      svg.appendChild(L(rt2.x + rt2.w + 2, 280, an2.x - 4, 280, "var(--ink-mute)", 1.1, null, "t8q0-ink"));
    }

    /* nodes */
    function addNode(nd) {
      var cx = nd.x + nd.w / 2;
      var g = k.S("g", { "data-node": nd.id, tabindex: "0", role: "button", "aria-label": nd.aria });
      g.style.cursor = "pointer";
      var rect = R(nd.x, nd.y, nd.w, nd.h, "var(--rule-soft)", "var(--bg)", 1);
      g.appendChild(rect);
      var p = { id: nd.id, rect: rect, g: g };
      if (nd.gate) {
        var label = T(nd.x + (mob ? 30 : 10), nd.labelY, "ACL 閘門", mob ? 12.5 : 13, { "text-anchor": "start", "font-weight": 700, fill: BLUE });
        label.style.pointerEvents = "none";
        g.appendChild(label);
        p.label = label;
        p.keys = [];
        nd.keyYs.forEach(function (yy, i) {
          var key = T(nd.x + (mob ? 30 : 10), yy, nd.keys[i], nd.keySize, { "text-anchor": "start", fill: "var(--ink-mute)" });
          key.style.pointerEvents = "none";
          g.appendChild(key);
          p.keys.push(key);
        });
      } else {
        var t1 = T(cx, nd.y + (mob ? 20 : 23), nd.main, mob ? 12 : 13, { "text-anchor": "middle", "font-weight": 700, fill: "var(--ink)" });
        var t2 = T(cx, nd.y + (mob ? 37 : 41), nd.sub, 11, { "text-anchor": "middle", fill: "var(--ink-mute)" });
        t1.style.pointerEvents = "none";
        t2.style.pointerEvents = "none";
        g.appendChild(t1);
        g.appendChild(t2);
        p.t1 = t1;
        p.t2 = t2;
      }
      var ring = R(nd.x - 3, nd.y - 3, nd.w + 6, nd.h + 6, "var(--ink)", "none", 1.4, 3);
      ring.setAttribute("stroke-dasharray", "3 2");
      ring.style.display = "none";
      ring.style.pointerEvents = "none";
      g.appendChild(ring);
      g.addEventListener("click", function () { select(nd.id); });
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          select(nd.id);
        }
      });
      function showRing() { ring.style.display = "inline"; }
      function hideRing() { ring.style.display = "none"; }
      g.addEventListener("focus", showRing);
      g.addEventListener("blur", hideRing);
      g.addEventListener("focusin", showRing);
      g.addEventListener("focusout", hideRing);
      parts.push(p);
      svg.appendChild(g);
    }
    ING.forEach(addNode);
    QRY.forEach(addNode);

    /* rejected-request chip */
    var chip = k.S("g", { "aria-hidden": "true" });
    chip.style.pointerEvents = "none";
    if (mob) {
      chip.appendChild(R(226, 236, 106, 18, RED, "var(--bg)", 1.2, 9));
      chip.appendChild(T(279, 249, "越權 × 擋下", 11, { "text-anchor": "middle", "font-weight": 700, fill: RED }));
      svg.appendChild(L(215, 245, 223, 245, RED, 1.3, null, "t8q0-red"));
    } else {
      chip.appendChild(R(206, 182, 104, 24, RED, "var(--bg)", 1.2, 3));
      chip.appendChild(T(258, 198, "越權 × 擋下", 11, { "text-anchor": "middle", "font-weight": 700, fill: RED }));
      svg.appendChild(L(250, 228, 274, 207, RED, 1.3, null, "t8q0-red"));
    }
    svg.appendChild(chip);

    /* one pointed annotation */
    var ANN = "先過濾、再檢索：越權 chunk 不進候選集。";
    if (mob) {
      svg.appendChild(T(10, 424, ANN, 11, { fill: "var(--ink)" }));
      svg.appendChild(L(184, 410, 184, 266, BLUE, 1.1));
      svg.appendChild(L(184, 266, 194, 264, BLUE, 1.1));
      svg.appendChild(C(196, 263, 2.2, BLUE));
    } else {
      svg.appendChild(T(14, 390, ANN, 11.5, { fill: "var(--ink)" }));
      var ax = 14 + estW(ANN, 11.5) + 10;
      svg.appendChild(L(ax, 386, 206, 340, BLUE, 1.1));
      svg.appendChild(C(204, 338, 2.2, BLUE));
    }

    k.show(svg);
    apply();
    k.note.textContent = "點節點或按 Tab / Enter：閘門夾在查詢箭頭上，越權請求在候選集之前就被擋下，不進上下文。";
  }

  draw();
};
