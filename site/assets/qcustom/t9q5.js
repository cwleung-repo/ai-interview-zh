/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: O(1) LRU + TTL Cache (HashMap -> Doubly-Linked List with HEAD/TAIL sentinels) step-by-step
 *   pointer transition across initial state, get(A) hit promote, put(D) evict tail + hash delete,
 *   and TTL lazy-delete + sharding/single-flight concurrency, grounded in knowledge/full/t9.json["t9q5"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STEPS = [
    {
      id: "init",
      shortM: "① 初始满容",
      shortD: "初始状态（cap=3，头最新 / 尾最旧）",
      nodes: [
        { k: "C", ttl: "t+50s", hi: false },
        { k: "B", ttl: "t+30s", hi: false },
        { k: "A", ttl: "t+20s", hi: false }
      ],
      evicted: "无",
      opCost: "哈希定位 O(1) + 哨兵链表摘插 O(1)",
      warn: false,
      descD: "哈希表存 key→节点指针，双向链表用头尾哨兵免判空；每个节点必须自带 key，淘汰尾部时才能 O(1) 同步删哈希表。",
      descM1: "哈希表存节点指针，头尾哨兵双向链表免判空；",
      descM2: "节点自带 key，淘汰尾部时同步 O(1) 删哈希项。"
    },
    {
      id: "get",
      shortM: "② get(A)前置",
      shortD: "get(A) 命中 → O(1) 摘链插至 HEAD 后",
      nodes: [
        { k: "A", ttl: "刚访问★", hi: true },
        { k: "C", ttl: "t+50s", hi: false },
        { k: "B", ttl: "最旧→待淘汰", hi: false }
      ],
      evicted: "无（B 退至尾部）",
      opCost: "O(1)（改 4 根前后指针）",
      warn: false,
      descD: "命中 A 后先查 expire_at 未过期，再凭借节点前后指针 O(1) 摘除并插到头哨兵后；用 dict 存时间戳扫描淘汰会退化成 O(n)。",
      descM1: "get(A) 命中先验 TTL，再 O(1) 摘链移至头部；",
      descM2: "若用 dict 存时间戳全表找最旧会退化为 O(n)。"
    },
    {
      id: "put",
      shortM: "③ put(D)淘汰尾",
      shortD: "put(D) 超容 → 删尾节点 B 并同步删哈希表",
      nodes: [
        { k: "D", ttl: "新写入★", hi: true },
        { k: "A", ttl: "t+20s", hi: false },
        { k: "C", ttl: "t+50s", hi: false }
      ],
      evicted: "淘汰 B（链表+哈希双删）",
      opCost: "O(1)（更新已存在 key 不增计数）",
      warn: false,
      descD: "容量满时直接删尾哨兵前的 B，靠 B.key 同步删哈希表项，再将 D 插头部；注意 cap=0 须拒写，更新旧 key 不改计数。",
      descM1: "满容时删尾节点 B 并按 B.key 同步删哈希表；",
      descM2: "注意 cap=0 拒写，更新旧 key 不增加容量计数。"
    },
    {
      id: "ttl",
      shortM: "④ TTL与高并发",
      shortD: "TTL 过期清扫 + 分片加锁 + Single-flight",
      nodes: [
        { k: "D", ttl: "单调时钟", hi: false },
        { k: "A", ttl: "已过期·惰性删", hi: true },
        { k: "C", ttl: "+随机抖动", hi: false }
      ],
      evicted: "惰性删 + 定期抽样清扫",
      opCost: "哈希分片降锁竞争 + Single-flight 防击穿",
      warn: true,
      descD: "TTL 须单调时钟 + 惰性删 + 定期抽样清扫加抖动防雪崩；高并发按 key 分片并配 single-flight 防击穿。",
      descM1: "TTL 须配惰性删+定期抽样清扫，且用单调时钟；",
      descM2: "高并发按 key 分片加锁，single-flight 防击穿。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on get(A) O(1) promote
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个操作步（或 Tab + 方向键）：观察哈希表与哨兵双向链表的 O(1) 指针变换、尾部淘汰及 TTL/高并发防坑。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "图示设计：Gemini");
      cr.setAttribute("data-author", "gemini");
      cr.style.cssText = "margin:6px 0 0;font-size:11.5px;color:var(--ink-mute);text-align:right;letter-spacing:.02em;";
      k.host.appendChild(cr);
    }
  }

  function T(x, y, s, size, extra) {
    var t = k.text(x, y, s, extra || {});
    t.style.setProperty("font-size", size + "px", "important");
    t.style.pointerEvents = "none";
    svg.appendChild(t);
    return t;
  }

  function S(tag, attrs) {
    var el = k.S(tag, attrs || {});
    svg.appendChild(el);
    return el;
  }

  function draw(focusIdx) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 520 : 448;

    svg = k.svgBox("O(1) LRU + TTL 缓存：哈希表与哨兵双向链表");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LRU 与 TTL 缓存哈希表加双向链表操作演进交互图");

    var cur = STEPS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "O(1) LRU + TTL 缓存结构" : "O(1) LRU + TTL 缓存：哈希表 × 哨兵双向链表 × 并发治理（cap=3 示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 步，看 O(1) 摘插、双删与 TTL 清扫" : "点下方 4 步演进，看 get/put 为何恒为 O(1)，以及 TTL 惰性删除与高并发分片防击穿", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STEPS.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-step": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STEPS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STEPS.length - 1) % STEPS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STEPS.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-step": st.id,
          "aria-label": st.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (st.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, st.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STEPS.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STEPS.length - 1) % STEPS.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      // Top row: HashMap keys
      T(28, pY + 24, "① HashMap（key → 链表节点指针，O(1) 定位）", 12, { fill: INK, "font-weight": "700" });
      var mapKeys = cur.nodes.map(function (n) { return n.k; });
      mapKeys.forEach(function (mk, mi) {
        var mx = 166 + mi * 144;
        var nd = cur.nodes[mi];
        var hiCol = nd.hi ? mainCol : RULE;
        S("rect", {
          x: mx, y: pY + 34, width: 112, height: 32, rx: 4,
          fill: nd.hi ? (cur.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
          stroke: hiCol, "stroke-width": nd.hi ? 1.5 : 1
        });
        T(mx + 56, pY + 54, "map['" + mk + "'] →", 11.5, { "text-anchor": "middle", fill: nd.hi ? mainCol : INK, "font-weight": "700" });
        // Vertical pointer down to DLL node
        S("line", { x1: mx + 56, y1: pY + 68, x2: mx + 56, y2: pY + 100, stroke: nd.hi ? mainCol : MUTE, "stroke-width": 1.4, "stroke-dasharray": "3 2" });
        S("polygon", { points: (mx + 56) + "," + (pY + 103) + " " + (mx + 52) + "," + (pY + 96) + " " + (mx + 60) + "," + (pY + 96), fill: nd.hi ? mainCol : MUTE });
      });

      // Bottom row: Doubly Linked List with HEAD & TAIL sentinels
      var ly = pY + 106;
      // HEAD sentinel
      S("rect", { x: 28, y: ly, width: 78, height: 54, rx: 4, fill: "rgba(100,116,139,0.12)", stroke: RULE });
      T(67, ly + 24, "HEAD", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "700" });
      T(67, ly + 42, "哨兵(最新)", 11.5, { "text-anchor": "middle", fill: MUTE });

      // 3 Data Nodes
      cur.nodes.forEach(function (nd, ni) {
        var nx = 148 + ni * 144;
        var stCol = nd.hi ? mainCol : BP;
        S("line", { x1: nx - 38, y1: ly + 27, x2: nx - 4, y2: ly + 27, stroke: INK, "stroke-width": 1.4 });
        S("rect", {
          x: nx, y: ly, width: 112, height: 54, rx: 5,
          fill: nd.hi ? (cur.warn ? "rgba(138,90,43,0.16)" : "rgba(29,78,216,0.14)") : "var(--bg)",
          stroke: stCol, "stroke-width": nd.hi ? 1.8 : 1.2,
          "stroke-dasharray": (cur.id === "ttl" && nd.hi) ? "4 3" : "none"
        });
        T(nx + 56, ly + 23, "Node(" + nd.k + ")", 12, { "text-anchor": "middle", fill: stCol, "font-weight": "700" });
        T(nx + 56, ly + 43, nd.ttl, 11.5, { "text-anchor": "middle", fill: nd.hi ? stCol : MUTE });
      });

      // TAIL sentinel
      var tx = 598;
      S("line", { x1: 548, y1: ly + 27, x2: tx - 4, y2: ly + 27, stroke: INK, "stroke-width": 1.4 });
      S("rect", { x: tx, y: ly, width: 92, height: 54, rx: 4, fill: "rgba(100,116,139,0.12)", stroke: RULE });
      T(tx + 46, ly + 24, "TAIL", 11.5, { "text-anchor": "middle", fill: MUTE, "font-weight": "700" });
      T(tx + 46, ly + 42, "哨兵(最旧)", 11.5, { "text-anchor": "middle", fill: MUTE });

      T(28, pY + 194, "淘汰/清理：" + cur.evicted + "   ｜   复杂度/并发：" + cur.opCost, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "双向链表顺序（HEAD 最新 → TAIL 最旧）", 11.5, { fill: INK, "font-weight": "700" });
      cur.nodes.forEach(function (nd, ni) {
        var ny = pY + 34 + ni * 46;
        var stCol = nd.hi ? mainCol : BP;
        S("rect", {
          x: 26, y: ny, width: W - 52, height: 36, rx: 4,
          fill: nd.hi ? (cur.warn ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": nd.hi ? 1.6 : 1,
          "stroke-dasharray": (cur.id === "ttl" && nd.hi) ? "4 3" : "none"
        });
        T(34, ny + 22, (ni === 0 ? "头·" : (ni === 2 ? "尾·" : "中·")) + "Node(" + nd.k + ") ← map['" + nd.k + "']", 11.5, {
          fill: stCol, "font-weight": "700"
        });
        T(W - 34, ny + 22, nd.ttl, 11.5, { "text-anchor": "end", fill: nd.hi ? stCol : MUTE, "font-weight": "600" });
      });

      T(26, pY + 194, "淘汰/清理：" + cur.evicted, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 220, "复杂度：" + cur.opCost.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 242, "Python OrderedDict.move_to_end 可直接复用语义", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "当前步骤：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "两概念解耦：TTL 管“多久算过期”，LRU 管“满了淘汰谁”；分布式多用本地 LRU + 一致性哈希分片。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "步骤：" + cur.shortM + "（TTL 与 LRU 独立）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "TTL 加随机抖动防雪崩，时间须用单调时钟。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("当前链表顺序（新→旧）", cur.nodes.map(function (n) { return n.k; }).join(" → "));
    k.addStat("淘汰 / 过期清理", cur.evicted);
    k.addStat("时间复杂度与并发", cur.opCost);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "O(1) LRU 靠哈希表定位加哨兵双向链表摘插（节点须存 key 以便同步删表）；TTL 需单调时钟、惰性删加定期抽样清扫，高并发按 key 分片并配 single-flight 防击穿。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
