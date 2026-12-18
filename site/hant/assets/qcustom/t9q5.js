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
      shortM: "① 初始滿容",
      shortD: "初始狀態（cap=3，頭最新 / 尾最舊）",
      nodes: [
        { k: "C", ttl: "t+50s", hi: false },
        { k: "B", ttl: "t+30s", hi: false },
        { k: "A", ttl: "t+20s", hi: false }
      ],
      evicted: "無",
      opCost: "雜湊定位 O(1) + 哨兵連結串列摘插 O(1)",
      warn: false,
      descD: "雜湊表存 key→節點指標，雙向連結串列用頭尾哨兵免判空；每個節點必須自帶 key，淘汰尾部時才能 O(1) 同步刪雜湊表。",
      descM1: "雜湊表存節點指標，頭尾哨兵雙向連結串列免判空；",
      descM2: "節點自帶 key，淘汰尾部時同步 O(1) 刪雜湊項。"
    },
    {
      id: "get",
      shortM: "② get(A)前置",
      shortD: "get(A) 命中 → O(1) 摘鏈插至 HEAD 後",
      nodes: [
        { k: "A", ttl: "剛訪問★", hi: true },
        { k: "C", ttl: "t+50s", hi: false },
        { k: "B", ttl: "最舊→待淘汰", hi: false }
      ],
      evicted: "無（B 退至尾部）",
      opCost: "O(1)（改 4 根前後指標）",
      warn: false,
      descD: "命中 A 後先查 expire_at 未過期，再憑藉節點前後指標 O(1) 摘除並插到頭哨兵後；用 dict 存時間戳掃描淘汰會退化成 O(n)。",
      descM1: "get(A) 命中先驗 TTL，再 O(1) 摘鏈移至頭部；",
      descM2: "若用 dict 存時間戳全表找最舊會退化為 O(n)。"
    },
    {
      id: "put",
      shortM: "③ put(D)淘汰尾",
      shortD: "put(D) 超容 → 刪尾節點 B 並同步刪雜湊表",
      nodes: [
        { k: "D", ttl: "新寫入★", hi: true },
        { k: "A", ttl: "t+20s", hi: false },
        { k: "C", ttl: "t+50s", hi: false }
      ],
      evicted: "淘汰 B（連結串列+雜湊雙刪）",
      opCost: "O(1)（更新已存在 key 不增計數）",
      warn: false,
      descD: "容量滿時直接刪尾哨兵前的 B，靠 B.key 同步刪雜湊表項，再將 D 插頭部；注意 cap=0 須拒寫，更新舊 key 不改計數。",
      descM1: "滿容時刪尾節點 B 並按 B.key 同步刪雜湊表；",
      descM2: "注意 cap=0 拒寫，更新舊 key 不增加容量計數。"
    },
    {
      id: "ttl",
      shortM: "④ TTL與高併發",
      shortD: "TTL 過期清掃 + 分片加鎖 + Single-flight",
      nodes: [
        { k: "D", ttl: "單調時鐘", hi: false },
        { k: "A", ttl: "已過期·惰性刪", hi: true },
        { k: "C", ttl: "+隨機抖動", hi: false }
      ],
      evicted: "惰性刪 + 定期抽樣清掃",
      opCost: "雜湊分片降鎖競爭 + Single-flight 防擊穿",
      warn: true,
      descD: "TTL 須單調時鐘 + 惰性刪 + 定期抽樣清掃加抖動防雪崩；高併發按 key 分片並配 single-flight 防擊穿。",
      descM1: "TTL 須配惰性刪+定期抽樣清掃，且用單調時鐘；",
      descM2: "高併發按 key 分片加鎖，single-flight 防擊穿。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on get(A) O(1) promote
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個操作步（或 Tab + 方向鍵）：觀察雜湊表與哨兵雙向連結串列的 O(1) 指標變換、尾部淘汰及 TTL/高併發防坑。";

  function addCredit() {
    var cr = k.host.querySelector(".qviz-credit");
    if (!cr) {
      cr = k.E("p", "qviz-credit", "圖示設計：Gemini");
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

    svg = k.svgBox("O(1) LRU + TTL 快取：雜湊表與哨兵雙向連結串列");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LRU 與 TTL 快取雜湊表加雙向連結串列操作演進互動圖");

    var cur = STEPS[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "O(1) LRU + TTL 快取結構" : "O(1) LRU + TTL 快取：雜湊表 × 哨兵雙向連結串列 × 併發治理（cap=3 示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 步，看 O(1) 摘插、雙刪與 TTL 清掃" : "點下方 4 步演進，看 get/put 為何恆為 O(1)，以及 TTL 惰性刪除與高併發分片防擊穿", 11.5, {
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
      T(28, pY + 24, "① HashMap（key → 連結串列節點指標，O(1) 定位）", 12, { fill: INK, "font-weight": "700" });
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
      T(tx + 46, ly + 42, "哨兵(最舊)", 11.5, { "text-anchor": "middle", fill: MUTE });

      T(28, pY + 194, "淘汰/清理：" + cur.evicted + "   ｜   複雜度/併發：" + cur.opCost, 11.5, { fill: mainCol, "font-weight": "700" });
    } else {
      T(26, pY + 21, "雙向連結串列順序（HEAD 最新 → TAIL 最舊）", 11.5, { fill: INK, "font-weight": "700" });
      cur.nodes.forEach(function (nd, ni) {
        var ny = pY + 34 + ni * 46;
        var stCol = nd.hi ? mainCol : BP;
        S("rect", {
          x: 26, y: ny, width: W - 52, height: 36, rx: 4,
          fill: nd.hi ? (cur.warn ? "rgba(138,90,43,0.14)" : "rgba(29,78,216,0.12)") : "rgba(100,116,139,0.06)",
          stroke: stCol, "stroke-width": nd.hi ? 1.6 : 1,
          "stroke-dasharray": (cur.id === "ttl" && nd.hi) ? "4 3" : "none"
        });
        T(34, ny + 22, (ni === 0 ? "頭·" : (ni === 2 ? "尾·" : "中·")) + "Node(" + nd.k + ") ← map['" + nd.k + "']", 11.5, {
          fill: stCol, "font-weight": "700"
        });
        T(W - 34, ny + 22, nd.ttl, 11.5, { "text-anchor": "end", fill: nd.hi ? stCol : MUTE, "font-weight": "600" });
      });

      T(26, pY + 194, "淘汰/清理：" + cur.evicted, 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, pY + 220, "複雜度：" + cur.opCost.slice(0, 22), 11.5, { fill: INK });
      T(26, pY + 242, "Python OrderedDict.move_to_end 可直接複用語義", 11.5, { fill: MUTE });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "當前步驟：" + cur.shortD, 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "兩概念解耦：TTL 管“多久算過期”，LRU 管“滿了淘汰誰”；分散式多用本地 LRU + 一致性雜湊分片。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "步驟：" + cur.shortM + "（TTL 與 LRU 獨立）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "TTL 加隨機抖動防雪崩，時間須用單調時鐘。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("當前連結串列順序（新→舊）", cur.nodes.map(function (n) { return n.k; }).join(" → "));
    k.addStat("淘汰 / 過期清理", cur.evicted);
    k.addStat("時間複雜度與併發", cur.opCost);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "O(1) LRU 靠雜湊表定位加哨兵雙向連結串列摘插（節點須存 key 以便同步刪表）；TTL 需單調時鐘、惰性刪加定期抽樣清掃，高併發按 key 分片並配 single-flight 防擊穿。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
