/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: RAG Permission/ACL enforcement comparing Prompt-only, Post-filter (Top-K eviction + log leak),
 *   Pre-filter (flattened inherited ACL in retrieval), and Full-chain (pre-filter + namespace + cache/tombstone
 *   revocation & negative regression tests), grounded in knowledge/full/t2.json["t2q7"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q7"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  // Low-privilege user queries Top-3 docs; corpus ranked by raw similarity:
  // #1 Secret-A (no ACL), #2 Secret-B (no ACL), #3 Secret-C (no ACL), #4 Public-1 (OK), #5 Public-2 (OK), #6 Public-3 (OK)
  var MODES = [
    {
      id: "prompt",
      shortM: "Prompt叮囑",
      shortD: "僅靠 Prompt 寫“不要洩露機密”",
      top3: [
        { lbl: "機密文件 A", ok: false, state: "進入上下文·洩露!" },
        { lbl: "機密文件 B", ok: false, state: "進入上下文·洩露!" },
        { lbl: "機密文件 C", ok: false, state: "進入上下文·洩露!" }
      ],
      validCnt: 0, leakCnt: 3, bypassRisk: "高危：一句注入即繞過，且寫入日誌/快取",
      warn: true,
      descD: "Prompt 裡的叮囑只是話術而非權限控制：無權文件已經塞進模型上下文、日誌與快取，任何提示注入都會直接吐出機密。",
      descM1: "Prompt 叮囑不是權限控制，注入一句即繞過；",
      descM2: "且機密已進入模型上下文、服務日誌與快取。"
    },
    {
      id: "post",
      shortM: "後置Post-filter",
      shortD: "先取 Top-3 再後置過濾（擠出+洩露面已開）",
      top3: [
        { lbl: "機密 A（刪）", ok: false, state: "曾進服務記憶體/日誌" },
        { lbl: "機密 B（刪）", ok: false, state: "曾進服務記憶體/日誌" },
        { lbl: "機密 C（刪）", ok: false, state: "曾進服務記憶體/日誌" }
      ],
      validCnt: 0, leakCnt: 3, bypassRisk: "中危：有權文件排第 4 名被擠掉 + 記憶體日誌洩露",
      warn: true,
      descD: "先取 Top-3 再過濾會返回 0 條——排第 4 名的公開文件被擠出，且無權內容已進服務記憶體與日誌。",
      descM1: "後置過濾會把排第 4 名的有權文件直接擠掉，",
      descM2: "導致返回為空，且無權內容已進入記憶體與日誌。"
    },
    {
      id: "pre",
      shortM: "前置Pre-filter",
      shortD: "向量檢索期 Pre-filter + 展平繼承 ACL",
      top3: [
        { lbl: "公開文件 1", ok: true, state: "有權命中 ✓" },
        { lbl: "公開文件 2", ok: true, state: "有權命中 ✓" },
        { lbl: "公開文件 3", ok: true, state: "有權命中 ✓" }
      ],
      validCnt: 3, leakCnt: 0, bypassRisk: "仍需補齊：撤權滯後與快取/Trace 旁路殘留",
      warn: false,
      descD: "入庫時把父目錄繼承權限展平為可過濾欄位，召回階段即按身份 pre-filter：無權文件零進入，有權文件順利填滿 Top-3。",
      descM1: "入庫展平繼承 ACL 並在召回期 pre-filter，",
      descM2: "無權內容零進入，但仍須封堵快取與撤權旁路。"
    },
    {
      id: "full",
      shortM: "全鏈路+撤權閉環",
      shortD: "前置強制分割槽 + ACL版本快取 + 越權負向迴歸",
      top3: [
        { lbl: "公開文件 1", ok: true, state: "名稱空間隔離 ✓" },
        { lbl: "公開文件 2", ok: true, state: "快取帶 ACL 版本 ✓" },
        { lbl: "公開文件 3", ok: true, state: "Tombstone 對賬 ✓" }
      ],
      validCnt: 3, leakCnt: 0, bypassRisk: "零旁路：強制服務層注入 + 負向越權用例迴歸",
      warn: false,
      descD: "服務層強制注入租戶分割槽 filter、答案與字首快取繫結 ACL 版本遇撤權立即失效，並用“低權查高密必返空”負向用例持續迴歸。",
      descM1: "服務層強制租戶分割槽 + 快取繫結 ACL 版本，",
      descM2: "配 tombstone 定期對賬與越權負向迴歸驗收。"
    }
  ];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Post-filter to immediately visualize the Top-K eviction bug
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 種權限方案（或 Tab + 方向鍵）：觀察低權限使用者檢索 Top-3 時，後置過濾與前置過濾在候選集與洩露面上的差異。";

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
    var H = mob ? 520 : 450;

    svg = k.svgBox("RAG 權限控制（ACL）：前置過濾 vs 後置過濾與旁路防洩");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "RAG 權限控制互動圖：對比 Prompt 叮囑、後置過濾、前置過濾與全鏈路撤權對 Top-3 召回和洩露面的影響");

    var cur = MODES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "RAG 權限控制：必須在召回層生效" : "RAG 權限控制（ACL）：前置 Pre-filter vs 後置 Post-filter 與旁路封堵（示意）", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "場景：低權限使用者查 Top-3（庫內前 3 條為機密）" : "場景：低權限使用者查 Top-3（相似度前 3 條為無權機密，第 4–6 條為有權公開文件）", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      MODES.forEach(function (m, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: by, width: bwM, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwM / 2, by + 19, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "12px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      MODES.forEach(function (m, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (m.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-mode": m.id,
          "aria-label": m.shortD, "aria-pressed": on ? "true" : "false", style: "cursor:pointer"
        });
        g.appendChild(k.S("rect", {
          x: bx, y: btnY, width: bwD, height: btnH, rx: 4,
          fill: on ? (m.warn ? "rgba(138,90,43,0.12)" : "rgba(29,78,216,0.12)") : "var(--bg)",
          stroke: stCol, "stroke-width": on ? 1.8 : 1
        }));
        var lbl = k.text(bx + bwD / 2, btnY + 20, m.shortM, {
          "text-anchor": "middle", fill: on ? stCol : INK, "font-weight": on ? "700" : "500"
        });
        lbl.style.setProperty("font-size", "11.5px", "important");
        lbl.style.pointerEvents = "none";
        g.appendChild(lbl);
        g.addEventListener("click", function () { sel = idx; draw(idx); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sel = idx; draw(idx); }
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % MODES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + MODES.length - 1) % MODES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    if (!mob) {
      T(28, pY + 23, "Top-3 召回槽位實際進入內容（藍=有權文件，棕=無權機密已觸達服務）", 12, { fill: INK, "font-weight": "700" });

      var sw = (W - 56 - 20) / 3;
      cur.top3.forEach(function (slot, si) {
        var sx = 28 + si * (sw + 10), sy = pY + 42;
        S("rect", {
          x: sx, y: sy, width: sw, height: 86, rx: 5,
          fill: slot.ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.14)",
          stroke: slot.ok ? BP : BROWN, "stroke-width": 1.4,
          "stroke-dasharray": (cur.id === "post" && !slot.ok) ? "4 3" : "none"
        });
        T(sx + sw / 2, sy + 24, "Top-" + (si + 1) + " 槽位", 11.5, { "text-anchor": "middle", fill: MUTE });
        T(sx + sw / 2, sy + 49, slot.lbl, 12.5, { "text-anchor": "middle", fill: slot.ok ? BP : BROWN, "font-weight": "700" });
        T(sx + sw / 2, sy + 72, slot.state, 11.5, { "text-anchor": "middle", fill: INK });
      });

      // Side-channel audit bar
      var scY = pY + 148;
      S("rect", {
        x: 28, y: scY, width: W - 56, height: 48, rx: 4,
        fill: cur.id === "full" ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.08)",
        stroke: cur.id === "full" ? BP : BROWN, "stroke-width": 1.1
      });
      T(38, scY + 20, "旁路與撤權狀態（快取 / Trace / 會話歷史 / 跨租戶字首快取）：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(38, scY + 39, cur.bypassRisk, 12, { fill: cur.id === "full" ? BP : BROWN, "font-weight": "700" });
    } else {
      T(26, pY + 21, "Top-3 召回槽位結果", 12, { fill: INK, "font-weight": "700" });
      cur.top3.forEach(function (slot, si) {
        var sy = pY + 34 + si * 46;
        S("rect", {
          x: 26, y: sy, width: W - 52, height: 38, rx: 4,
          fill: slot.ok ? "rgba(29,78,216,0.10)" : "rgba(138,90,43,0.14)",
          stroke: slot.ok ? BP : BROWN, "stroke-width": 1.2,
          "stroke-dasharray": (cur.id === "post" && !slot.ok) ? "4 3" : "none"
        });
        T(34, sy + 23, "#" + (si + 1) + " " + slot.lbl, 11.5, { fill: slot.ok ? BP : BROWN, "font-weight": "700" });
        T(W - 34, sy + 23, slot.state, 11.5, { "text-anchor": "end", fill: INK });
      });

      S("rect", {
        x: 26, y: pY + 180, width: W - 52, height: 62, rx: 4,
        fill: cur.id === "full" ? "rgba(29,78,216,0.08)" : "rgba(138,90,43,0.09)",
        stroke: cur.id === "full" ? BP : BROWN, "stroke-width": 1.1
      });
      T(34, pY + 201, "旁路與撤權校驗：", 11.5, { fill: MUTE, "font-weight": "600" });
      T(34, pY + 225, cur.bypassRisk.slice(0, 23), 11.5, { fill: cur.id === "full" ? BP : BROWN, "font-weight": "700" });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "有效召回：" + cur.validCnt + "/3 條有權文件 ｜ 觸達機密：" + cur.leakCnt + " 條", 12.5, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "驗收鐵律：用“低權限查高密文件必返空”的負向用例進迴歸集，權限模型一改立即全量重跑。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "有權命中 " + cur.validCnt + "/3 ｜ 觸達機密 " + cur.leakCnt + " 條", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "用“低權查高密返空”負向用例做持續迴歸。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("有權文件有效召回", cur.validCnt + " / 3 條");
    k.addStat("無權機密觸達服務數", cur.leakCnt + " 條（" + (cur.leakCnt === 0 ? "零越權" : "已開洩露面") + "）");
    k.addStat("旁路與撤權防線", cur.bypassRisk);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "ACL 必須在向量檢索階段前置 pre-filter（且展平繼承權限）；後置過濾既擠掉有權文件又已開啟日誌/記憶體洩露面，撤權須靠版本快取失效與 tombstone 對賬。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
