/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Multi-stage Text-to-SQL funnel (3000 schematic tables -> 24 linked tables -> 5 SQL candidates
 *   voted by execution result -> DB read-only sandbox), grounded in knowledge/full/t8.json["t8q6"].
 * - Computes exact table-reduction ratio (99.2%) and execution-voting consensus (3/5 matching result sets
 *   despite distinct SQL syntax), proving why execution accuracy (EX) beats string match.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var TOTAL_TABLES = 3000; // schematic thousands-of-tables warehouse
  var LINKED_TABLES = 24;
  var REDUCE_PCT = ((TOTAL_TABLES - LINKED_TABLES) / TOTAL_TABLES) * 100; // 99.2%

  /* 5 sampled SQL candidates and their execution result buckets (demonstrating execution voting) */
  var CANDS = [
    { id: "SQL #1", syntax: "GROUP BY + WHERE",      res: "結果集 A（12 行）", agree: true },
    { id: "SQL #2", syntax: "CTE + JOIN 等價寫法",   res: "結果集 A（12 行）", agree: true },
    { id: "SQL #3", syntax: "子查詢 + HAVING 等價",  res: "結果集 A（12 行）", agree: true },
    { id: "SQL #4", syntax: "漏 JOIN 維表",          res: "結果集 B（8 行）",  agree: false },
    { id: "SQL #5", syntax: "過濾條件寫反",          res: "空結果（0 行）",    agree: false }
  ];
  var AGREE_CNT = CANDS.filter(function (c) { return c.agree; }).length; // 3 / 5

  var STAGES = [
    {
      id: "link", name: "① Schema + 列值檢索", mobName: "① 檢索表/值",
      metric: TOTAL_TABLES + " → " + LINKED_TABLES + " 張（−" + REDUCE_PCT.toFixed(1) + "%）",
      descD: "按表描述/列名/歷史 SQL 召回幾十張表並補主外來鍵，同時索引列舉列值（城市/產品名）防 WHERE 寫錯。",
      descM: ["召回幾十張候選表並補主外來鍵，", "同時索引列值防 WHERE 列舉寫錯。"]
    },
    {
      id: "vote", name: "② 多候選執行投票", mobName: "② 執行投票",
      metric: AGREE_CNT + "/5 候選結果一致（60%）",
      descD: "固定方言取樣多條候選，按執行結果集投票（3 種寫法產出同一結果集 A），比字串比對可靠得多。",
      descM: ["3 種等價 SQL 寫法產出同一結果集 A：", "執行投票遠勝字串相似度比對。"]
    },
    {
      id: "check", name: "③ 校驗與空結果排查", mobName: "③ 校驗/空查",
      metric: "語法 + 表列存在性 + 改寫上限",
      descD: "先查語法與表列存在性；0 行時去過濾或對底表 count 區分“條件錯”與“真無資料”，並設改寫上限。",
      descM: ["先查語法與表列；空結果先查底表 count", "區分條件錯還是真無資料，限改寫次數。"]
    },
    {
      id: "sec", name: "④ 資料庫側權限沙箱", mobName: "④ DB 沙箱",
      metric: "只讀賬號 + 行級檢視 + 掃描上限",
      descD: "權限落資料庫（只讀賬號、行級檢視、禁跨庫 JOIN、掃描與行數上限），絕不靠 prompt 勸阻，附 SQL 留審計。",
      descM: ["權限落資料庫只讀檢視與掃描上限，", "絕不靠 prompt 勸阻，結果附 SQL 留審計。"]
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default: execution voting (highlights the signature Text-to-SQL engineering insight)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點四道核心關口（或 Tab 後按方向鍵）：從數千張表檢索列值，到多候選執行投票與資料庫側只讀沙箱。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 506 : 446;

    svg = k.svgBox("數千張表 Text-to-SQL：Schema+列值檢索、執行投票與 DB 權限沙箱");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "數倉 Text-to-SQL 四階段漏斗圖：從 3000 張示意表檢索 24 張候選表，取樣 5 條 SQL 按執行結果投票（3/5 一致），再經資料庫只讀沙箱執行。");

    if (mob) {
      T(12, 24, "Text-to-SQL 四道關鍵工程關口", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "縮表 99.2% · 執行投票 · DB 沙箱", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點階段檢視縮表漏斗、5 候選投票與權限邊界", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "千表 Text-to-SQL：縮表 99.2% + 執行結果投票 + 資料庫只讀沙箱", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "以 3000→24 張表與 5 條取樣候選（結構示意）展示每層職責；主指標看執行準確率 EX 而非字串一致", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 4 stage chips */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 10;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < STAGES.length; i++) {
      var st = STAGES[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, mob ? st.mobName : st.name, mob ? 11.5 : 12, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var subS = i === 0 ? "−99.2% 表" : (i === 1 ? "3/5 共識" : (i === 2 ? "空查自證" : "DB 強控"));
      var t2 = T(cx + chipW / 2, chipY + 34, subS, 11.5, { "text-anchor": "middle", fill: MUTE });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-stage", st.id);
      hit.setAttribute("aria-label", st.name + "：" + st.metric);

      (function (idx, rEl) {
        hit.addEventListener("click", function () { select(idx, false); });
        hit.addEventListener("focus", function () {
          rEl.setAttribute("display", "");
          if (sel !== idx) select(idx, false);
        });
        hit.addEventListener("blur", function () { rEl.setAttribute("display", "none"); });
        hit.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault(); select(idx, false);
          } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault(); select(Math.min(STAGES.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(STAGES.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    var rY = mob ? 416 : 362;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "評估分層統計：單表 / 多表 JOIN / 巢狀聚合 EX。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "評估口徑：以執行準確率 EX（結果集匹配）為主指標，分層統計單表、多表 JOIN 與巢狀聚合；跨表錯誤多源於 schema linking。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(STAGES.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var st = STAGES[sel];

    for (var i = 0; i < STAGES.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      var col = on ? (i === 3 ? BROWN : BP) : RULE;
      c.box.style.stroke = col;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? (i === 3 ? "rgba(138,90,43,.09)" : "rgba(53,83,255,.08)") : "none";
      c.t1.style.fill = on ? col : INK;
      c.t2.style.fill = on ? INK : MUTE;
      c.hit.setAttribute("aria-pressed", on ? "true" : "false");
    }

    while (els.dynG.firstChild) els.dynG.removeChild(els.dynG.firstChild);
    var dg = els.dynG;

    function dt(x, y, s, size, extra) {
      var t = k.text(x, y, s, extra || {});
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      dg.appendChild(t);
      return t;
    }

    var xL = mob ? 10 : 16;
    var wTot = mob ? 340 : 688;
    var topY = mob ? 138 : 128;

    if (sel === 0) {
      /* Stage 1: Table & column-value linking funnel */
      var rows0 = [
        { label: "全量數倉表（示意）", val: "3000 張", frac: 1.0, col: MUTE },
        { label: "表描述 + 列名 + 歷史 SQL 召回", val: "24 張（0.8%）", frac: 0.14, col: BP },
        { label: "補全主外來鍵 + 常用 JOIN 路徑", val: "連通圖", frac: 0.24, col: BP },
        { label: "列值索引（列舉/城市/產品名）", val: "防 WHERE 寫錯", frac: 0.36, col: BROWN }
      ];
      for (var r0 = 0; r0 < rows0.length; r0++) {
        var ry0 = topY + r0 * (mob ? 62 : 52);
        var rw = Math.max(mob ? 84 : 150, rows0[r0].frac * (wTot - 20));
        dt(xL + 4, ry0 + 16, rows0[r0].label, 12, { fill: INK, "font-weight": 700 });
        dt(xL + wTot - 4, ry0 + 16, rows0[r0].val, 12, { "text-anchor": "end", fill: rows0[r0].col, "font-weight": 700 });
        dg.appendChild(k.S("rect", {
          x: xL + 4, y: ry0 + 24, width: rw, height: mob ? 20 : 18, rx: 3,
          fill: rows0[r0].col, opacity: r0 === 0 ? 0.35 : 0.82
        }));
      }
    } else if (sel === 1) {
      /* Stage 2: 5 SQL candidates execution voting */
      dt(xL + 4, topY + 12, "5 條取樣候選（固定方言）→ 沙箱執行 → 按結果集投票：", 12, { fill: INK, "font-weight": 700 });
      for (var ci = 0; ci < CANDS.length; ci++) {
        var cd = CANDS[ci];
        var cy = topY + 26 + ci * (mob ? 44 : 38);
        var cH = mob ? 36 : 30;
        var cCol = cd.agree ? BP : MUTE;
        dg.appendChild(k.S("rect", {
          x: xL, y: cy, width: wTot, height: cH, rx: 4,
          fill: cd.agree ? "rgba(53,83,255,.07)" : "var(--bg-surface)",
          stroke: cCol, "stroke-width": cd.agree ? 1.4 : 1
        }));
        if (mob) {
          dt(xL + 8, cy + 15, cd.id + " · " + cd.syntax, 11.5, { fill: INK, "font-weight": 700 });
          dt(xL + 8, cy + 31, cd.res + (cd.agree ? "（勝出共識 3/5）" : "（少數派）"), 11.5, { fill: cCol, "font-weight": cd.agree ? 700 : 400 });
        } else {
          dt(xL + 12, cy + 20, cd.id, 12, { fill: cCol, "font-weight": 700 });
          dt(xL + 80, cy + 20, cd.syntax, 12, { fill: INK });
          dt(xL + wTot - 12, cy + 20, cd.res + (cd.agree ? "  ✓ 共識票" : "  · 淘汰"), 12, {
            "text-anchor": "end", fill: cCol, "font-weight": cd.agree ? 700 : 400
          });
        }
      }
    } else if (sel === 2) {
      /* Stage 3: Validation + Empty-result disambiguation */
      var checks = [
        { k: "1. 語法解析 + 表列存在性", v: "不透過即攔回改寫（不進數倉）", col: BP },
        { k: "2. 沙箱試跑返回 0 行",     v: "絕不直接返回空結果，進入對照排查", col: BROWN },
        { k: "3. 對照查詢（去條件/底表 count）", v: "區分“WHERE 寫錯”與“資料真為空”", col: BP },
        { k: "4. 改寫重試上限",           v: "到達上限即如實告知，防燒光預算", col: RED }
      ];
      for (var ki = 0; ki < checks.length; ki++) {
        var ky = topY + ki * (mob ? 62 : 52);
        dg.appendChild(k.S("rect", {
          x: xL, y: ky, width: wTot, height: mob ? 50 : 42, rx: 4,
          fill: "var(--bg-surface)", stroke: checks[ki].col, "stroke-width": 1.3
        }));
        dt(xL + 10, ky + (mob ? 19 : 25), checks[ki].k, 12, { fill: checks[ki].col, "font-weight": 700 });
        if (mob) {
          dt(xL + 10, ky + 39, checks[ki].v, 11.5, { fill: INK });
        } else {
          dt(xL + wTot - 12, ky + 25, checks[ki].v, 12, { "text-anchor": "end", fill: INK });
        }
      }
    } else {
      /* Stage 4: DB-side security boundary vs weak prompt */
      var layers = [
        { k: "✗ 僅靠 Prompt 寫“別查工資表”", v: "機率性勸阻，越權注入可直接繞過", col: RED, dash: true },
        { k: "✓ 資料庫只讀賬號 + 白名單表",   v: "物理禁止寫操作與越權跨庫 JOIN", col: BROWN, dash: false },
        { k: "✓ 行級權限檢視（Row-level View）", v: "按租戶/角色在 DB 層強制隔離行", col: BROWN, dash: false },
        { k: "✓ 掃描量 / 超時 / 返回行數硬上限", v: "防笛卡爾積拖垮數倉，附 SQL 留審計", col: BP, dash: false }
      ];
      for (var li = 0; li < layers.length; li++) {
        var ly = topY + li * (mob ? 62 : 52);
        dg.appendChild(k.S("rect", {
          x: xL, y: ly, width: wTot, height: mob ? 50 : 42, rx: 4,
          fill: layers[li].dash ? "rgba(176,52,77,.06)" : "rgba(138,90,43,.07)",
          stroke: layers[li].col, "stroke-width": 1.3,
          "stroke-dasharray": layers[li].dash ? "4 3" : "none"
        }));
        dt(xL + 10, ly + (mob ? 19 : 25), layers[li].k, 12, { fill: layers[li].col, "font-weight": 700 });
        if (mob) {
          dt(xL + 10, ly + 39, layers[li].v, 11.5, { fill: INK });
        } else {
          dt(xL + wTot - 12, ly + 25, layers[li].v, 12, { "text-anchor": "end", fill: INK });
        }
      }
    }

    var accent = sel === 3 ? BROWN : BP;
    if (mob) {
      els.read[0].textContent = st.mobName + "：" + st.metric;
      els.read[0].style.fill = accent;
      els.read[1].textContent = st.descM[0];
      els.read[2].textContent = st.descM[1];
    } else {
      els.read[0].textContent = st.name + "：" + st.metric;
      els.read[0].style.fill = accent;
      els.read[1].textContent = st.descD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("當前關口", st.mobName);
    k.addStat("縮表比例（示意）", TOTAL_TABLES + " → " + LINKED_TABLES + " 張（−" + REDUCE_PCT.toFixed(1) + "%）");
    k.addStat("執行投票共識", AGREE_CNT + " / " + CANDS.length + "（" + (AGREE_CNT / CANDS.length * 100).toFixed(0) + "%）");
    k.addStat("權限強制層", "資料庫只讀檢視（非 Prompt）");
  }

  k.note.textContent = "圖中 3000→24 張表與 5 條候選為結構示意計數，用於說明 schema/列值檢索、執行結果投票與資料庫側只讀權限沙箱的分工；主指標為執行準確率 EX。";

  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var now = window.innerWidth <= 640;
      if (now !== mob) draw();
    }, 120);
  });
};
