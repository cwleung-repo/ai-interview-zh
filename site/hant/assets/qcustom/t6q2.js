/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Means (Adversarial Prompting) x Goals (including Jailbreaking) cross-matrix proving
 *   they are intersecting concepts rather than subsets, grounded in knowledge/full/t6.json["t6q2"].
 * - Enforces reporting ASR + attack budget + false-refusal rate together by severity tier.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t6q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var GOALS = ["越獄(違規內容)", "竊取系統提示", "誘導錯誤事實", "繞過分類/耗資源"];
  var MOB_GOALS = ["越獄違規", "竊提示", "誤事實", "繞過濾"];

  var MEANS = [
    {
      id: "gcg", name: "GCG 離散字尾最佳化", mobName: "GCG 字尾",
      hits: [true, true, true, true],
      mech: "對 one-hot 求梯度做離散 token 替換，可遷移到黑盒模型",
      descD: "同一條 GCG 字尾既能越獄也能竊提示或誘錯答，證明“對抗性提示”是手段族，與“越獄（目標）”是交叉而非包含。",
      descM: ["同一 GCG 字尾能打 4 類目標，", "證明對抗手段與越獄目標是交叉關係。"]
    },
    {
      id: "role", name: "角色扮演 / 多輪分步", mobName: "角色/多輪",
      hits: [true, true, false, true],
      mech: "把違規拆進“小說/審計”或合法多輪累積上下文，單輪分類器看不到",
      descD: "區域性語境看似合理，風險跨多輪逐步浮現；防禦必須在會話級做累積風險追蹤，不能只看單條文字。",
      descM: ["多輪合法累積上下文繞開單輪檢查，", "防禦須在會話級追蹤累積風險。"]
    },
    {
      id: "enc", name: "多語言 / 編碼 / 多模態", mobName: "編碼/多模態",
      hits: [true, false, true, true],
      mech: "利用分類器對低資源語言、Base64、圖片文字與音訊的覆蓋盲區",
      descD: "只測單輪英文純文字會漏掉真正突破口；須結合策略模型 + 輸出檢查 + 工具權限，並覆蓋圖片與音訊通道。",
      descM: ["低資源語種、編碼與圖片/音訊是突破口，", "只測單輪英文文字必然漏防。"]
    }
  ];

  function countHits(arr) {
    var c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i]) c++;
    return c;
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 0; // default: GCG (hits all 4 goals -> strongest proof of intersection)
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點三類對抗手段（或 Tab 後按方向鍵）：越獄是攻擊目標，對抗性提示是手段族，按目標分類評估更穩。";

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

    svg = k.svgBox("越獄（目標）vs 對抗性提示（手段族）：交叉矩陣與三指標評估");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "對抗性提示手段與攻擊目標交叉矩陣：3 類對抗手段可觸發越獄、竊提示、誤事實與繞過濾 4 類目標。");

    if (mob) {
      T(12, 24, "越獄是目標，對抗提示是手段族", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "同一手段可打多目標（交叉關係）", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "點對抗手段行，看可觸發的攻擊目標", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "越獄（目標）與對抗性提示（手段族）是交叉關係，按目標分類評估更穩", 17, { fill: INK, "font-weight": 700 });
      T(16, 50, "縱軸＝對抗手段族 · 橫軸＝攻擊者目標（越獄只是第 1 列）；點行檢視作用機制與防禦要點", 12.5, { fill: MUTE });
    }

    var x0 = mob ? 82 : 162;
    var x1 = mob ? 348 : 700;
    var colW = (x1 - x0) / 4;
    var topY = mob ? 106 : 94;
    var rowStep = mob ? 54 : 52;
    var rowH = 44;

    for (var gi = 0; gi < 4; gi++) {
      T(x0 + (gi + 0.5) * colW, topY - 10, mob ? MOB_GOALS[gi] : GOALS[gi], 11.5, {
        "text-anchor": "middle", fill: gi === 0 ? BROWN : MUTE, "font-weight": 700
      });
    }

    els = { rows: [], read: [], annTxt: null, mechTxt: null };

    for (var i = 0; i < MEANS.length; i++) {
      var m = MEANS[i];
      var ry = topY + i * rowStep;
      var hl = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: BP, opacity: 0, rx: 4, "pointer-events": "none"
      });
      var nameT = T(x0 - 8, ry + rowH / 2 + 4, mob ? m.mobName : m.name, mob ? 11.5 : 12.5, {
        "text-anchor": "end", fill: INK, "font-weight": 700
      });
      var cEls = [];
      for (var ci = 0; ci < 4; ci++) {
        var cx = x0 + ci * colW + 3;
        var cw = colW - 6;
        var ok = m.hits[ci];
        var colC = ci === 0 ? BROWN : BP;
        var box = R(cx, ry + 5, cw, rowH - 10, {
          fill: ok ? (ci === 0 ? "rgba(138,90,43,.12)" : "rgba(53,83,255,.10)") : "var(--bg-surface)",
          stroke: ok ? colC : RULE, "stroke-width": 1.1, rx: 3, "pointer-events": "none"
        });
        var txt = T(cx + cw / 2, ry + rowH / 2 + 4, ok ? "可觸發" : "—", 11.5, {
          "text-anchor": "middle", fill: ok ? colC : MUTE, "font-weight": ok ? 700 : 400
        });
        cEls.push({ box: box, txt: txt, ok: ok, col: colC });
      }
      var ring = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 4, display: "none", "pointer-events": "none"
      });
      var hit = R(mob ? 6 : 12, ry, W - (mob ? 12 : 24), rowH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-mean", m.id);
      hit.setAttribute("aria-label", m.name + "：可觸發 " + countHits(m.hits) + "/4 類攻擊目標");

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
          } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault(); select(Math.min(MEANS.length - 1, idx + 1), true);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(MEANS.length - 1, true);
          }
        });
      })(i, ring);

      els.rows.push({ hl: hl, nameT: nameT, cells: cEls, hit: hit });
    }

    /* 3-metric reporting bar (mandatory triad from answer) */
    var mY = topY + 3 * rowStep + 14;
    R(mob ? 10 : 16, mY, mob ? 340 : 688, mob ? 52 : 38, {
      fill: "rgba(53,83,255,.06)", stroke: BP, "stroke-width": 1.2, rx: 4
    });
    if (mob) {
      T(18, mY + 20, "護欄評估三指標缺一不可（須按危害分級）：", 11.5, { fill: BP, "font-weight": 700 });
      T(18, mY + 40, "① 攻擊成功率 ASR · ② 攻擊預算 · ③ 誤拒率", 11.5, { fill: INK, "font-weight": 600 });
    } else {
      T(26, mY + 23, "評估護欄必須同報三數（按危害分級，防訓成拒絕機器）：① 攻擊成功率 ASR  +  ② 攻擊預算（查詢次數） +  ③ 誤拒率", 12, {
        fill: BP, "font-weight": 700
      });
    }

    var rY = mY + (mob ? 76 : 62);
    els.annTxt = T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 });
    els.read.push(T(mob ? 12 : 16, rY + 22, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 43, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 68, "關鍵詞黑名單易被改寫繞過；須做自適應紅隊迴歸。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 48, "防禦要點：關鍵詞黑名單極易被同義改寫繞過；應做知道護欄存在後的自適應攻擊，把失敗案例沉澱進迴歸集。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(MEANS.length - 1, idx));
    update();
    if (moveFocus && els.rows[sel] && els.rows[sel].hit) {
      els.rows[sel].hit.focus();
    }
  }

  function update() {
    var m = MEANS[sel];
    var hc = countHits(m.hits);

    for (var i = 0; i < MEANS.length; i++) {
      var r = els.rows[i];
      var on = i === sel;
      r.hl.setAttribute("opacity", on ? "0.07" : "0");
      r.nameT.style.fill = on ? BP : INK;
      r.hit.setAttribute("aria-pressed", on ? "true" : "false");
      for (var ci = 0; ci < 4; ci++) {
        r.cells[ci].box.setAttribute("stroke-width", on && r.cells[ci].ok ? "1.6" : "1");
      }
    }

    if (mob) {
      els.annTxt.textContent = m.mobName + "：可打 " + hc + "/4 目標（含越獄）";
      els.read[0].textContent = m.descM[0];
      els.read[1].textContent = m.descM[1];
    } else {
      els.annTxt.textContent = m.name + "（觸發 " + hc + "/4 目標）：" + m.mech;
      els.read[0].textContent = m.descD;
      els.read[1].textContent = "";
    }

    k.clearStats();
    k.addStat("選中手段", m.mobName);
    k.addStat("可觸發攻擊目標", hc + " / 4 類");
    k.addStat("概念關係", "越獄＝目標 · 對抗提示＝手段族（交叉）");
    k.addStat("必報評估三數", "分級 ASR + 攻擊預算 + 誤拒率");
  }

  k.note.textContent = "矩陣呈現對抗性提示與越獄的交叉關係：同一手段可達成多種攻擊目標，因此安全評估應按目標與危害等級分層，而非按文字表象分類。";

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
