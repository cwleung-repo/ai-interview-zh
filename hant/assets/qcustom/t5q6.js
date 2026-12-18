/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Request-level Trace Span Waterfall (Gateway -> Retrieval -> Rerank -> LLM -> Post-process)
 *   + 5 Mandatory Replay-Pinning Fields grounded strictly in knowledge/full/t5.json["t5q6"].
 * - All span durations are explicitly labeled schematic (示意) with live share % & replay field checks.
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t5q6"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");
  if (!k.host.querySelector(".qviz-credit")) {
    k.host.appendChild(k.E("p", "qviz-credit", "圖示設計：Gemini"));
  }

  var INK = "var(--ink)";
  var MUTE = "var(--ink-mute)";
  var RULE = "var(--rule-soft)";
  var BP = "var(--blueprint)";
  var BROWN = "var(--lab-brown-1, #8a5a2b)";
  var BG = "var(--bg)";

  // 5 mandatory replay fields listed directly in t5q6 [回放所需欄位]
  var REPLAY_FIELDS = ["模型版本", "Prompt 版本", "解碼引數", "檢索快照", "工具返回"];

  // Schematic span timeline (示意 units, total = 1000 ms)
  var SPANS = [
    {
      name: "Gateway 接入", mobName: "Gateway", start: 0, dur: 40,
      pins: [1],
      logD: "全量記 trace_id、租戶、錯誤碼；正文入庫前按欄位脫敏。",
      logM: ["全量記 trace_id/租戶/錯誤碼；", "正文採樣並在入庫前按類脫敏。"],
      role: "入口鑑權 · 租戶成本歸因起點"
    },
    {
      name: "檢索 Retrieval", mobName: "檢索", start: 40, dur: 140,
      pins: [3],
      logD: "帶父子 span 關聯並行檢索，鎖檢索快照以區分「召回錯」還是「生成錯」。",
      logM: ["父子 span 串聯並行召回；", "必須鎖檢索快照才能復現壞答。"],
      role: "召回歸因 · 必鎖索引快照"
    },
    {
      name: "重排 Rerank", mobName: "重排", start: 180, dur: 90,
      pins: [3],
      logD: "記錄候選排序前後的 top-k 截斷結果，支援單獨重放做消融對比。",
      logM: ["記錄重排前後 top-k 截斷，", "支援單獨重放做消融定位。"],
      role: "精排過濾 · 獨立消融節點"
    },
    {
      name: "LLM 生成", mobName: "LLM 生成", start: 270, dur: 660,
      pins: [0, 1, 2, 4],
      logD: "佔主延遲與主成本；記錄模型/Prompt 版本、解碼引數、token 與工具返回。",
      logM: ["佔主耗時與成本；鎖模型、Prompt、", "解碼引數與工具返回才可重放。"],
      role: "主延遲/成本 · 鎖模型與引數"
    },
    {
      name: "後處理 / 護欄", mobName: "後處理", start: 930, dur: 70,
      pins: [1, 4],
      logD: "校驗引用、結構化輸出與脫敏；聚合使用者點踩/改寫/追問等弱訊號。",
      logM: ["校驗引用與輸出格式；", "按會話聚合點踩/追問弱訊號。"],
      role: "合規輸出 · 弱訊號會話聚合"
    }
  ];

  var TOTAL = 1000;
  var cur = 3; // LLM generation default
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選請求瀑布流中的任意 Span，檢視耗時佔比、排障職責與必鎖回放欄位（示意）。";

  function draw(restoreFocus) {
    var mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 548 : 458;
    var sp = SPANS[cur];
    var pct = (sp.dur / TOTAL) * 100;

    var svg = k.svgBox("LLM 可觀測性：請求級 Trace 瀑布流與回放欄位");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "LLM 請求級 Trace Span 瀑布流與五項回放鎖定欄位互動圖");

    function T(x, y, s, size, extra) {
      var o = extra || {};
      var t = k.text(x, y, s, o);
      t.style.setProperty("font-size", size + "px", "important");
      t.style.pointerEvents = "none";
      return t;
    }

    var padX = mob ? 12 : 24;
    svg.appendChild(T(padX, 24, mob ? "請求級 Trace 與回放鎖定（示意）" : "請求級 Trace 瀑布流：每段可拆解、可消融、可重放（耗時示意）", mob ? 13 : 15, { "font-weight": 700, fill: INK }));
    svg.appendChild(T(padX, 42, mob ? "總時長 1000 單位示意；點選 Span 檢視欄位" : "總耗時以 1000 單位示意（0%–100%）；只有完整鎖定 5 項版本與快照才能復現壞回答", 11.5, { fill: MUTE }));

    // Waterfall panel
    var chY = 56, chH = mob ? 242 : 228;
    svg.appendChild(k.S("rect", { x: padX, y: chY, width: W - padX * 2, height: chH, rx: 8, fill: BG, stroke: RULE, "stroke-width": 1 }));

    var axL = padX + (mob ? 76 : 118), axR = W - padX - (mob ? 18 : 28);
    var axW = axR - axL;
    var rowY0 = chY + 20, rowStep = mob ? 39 : 37, barH = 22;
    var axisY = rowY0 + SPANS.length * rowStep + 2;

    // 0%, 25%, 50%, 75%, 100% gridlines
    [0, 25, 50, 75, 100].forEach(function (p) {
      var gx = axL + (p / 100) * axW;
      svg.appendChild(k.S("line", { x1: gx, y1: rowY0 - 6, x2: gx, y2: axisY, stroke: RULE, "stroke-width": 1, "stroke-dasharray": p === 0 ? "" : "3,3" }));
      svg.appendChild(T(gx, axisY + 15, p + "%", 11.5, { "text-anchor": p === 0 ? "start" : (p === 100 ? "end" : "middle"), fill: MUTE }));
    });

    SPANS.forEach(function (item, idx) {
      var ry = rowY0 + idx * rowStep;
      var active = idx === cur;
      var sx = axL + (item.start / TOTAL) * axW;
      var sw = Math.max(8, (item.dur / TOTAL) * axW);
      var itemPct = Math.round(item.dur / TOTAL * 100);

      if (active) {
        svg.appendChild(k.S("rect", {
          x: padX + 4, y: ry - 5, width: W - padX * 2 - 8, height: barH + 10, rx: 6,
          fill: "var(--svg-tint-blue)", stroke: BP, "stroke-width": 1.4
        }));
      }

      svg.appendChild(T(axL - 8, ry + 15, mob ? item.mobName : item.name, 11.5, {
        "text-anchor": "end", "font-weight": active ? 700 : 500, fill: active ? BP : INK
      }));

      svg.appendChild(k.S("rect", {
        x: sx, y: ry, width: sw, height: barH, rx: 4,
        fill: active ? BP : "var(--svg-bar-blue-mid)"
      }));

      var inside = sw > 42;
      var valStr = itemPct + "%";
      var tx = inside ? (sx + sw / 2) : (sx + sw + 6 > axR - 22 ? sx - 6 : sx + sw + 6);
      var anc = inside ? "middle" : (sx + sw + 6 > axR - 22 ? "end" : "start");
      svg.appendChild(T(tx, ry + 15, valStr, 11.5, {
        "text-anchor": anc, "font-weight": 700, fill: inside ? (active ? "var(--on-accent)" : INK) : (active ? BP : MUTE)
      }));

      var hit = k.S("rect", {
        x: padX + 4, y: ry - 5, width: W - padX * 2 - 8, height: barH + 10, rx: 6,
        fill: "transparent", tabindex: "0", role: "button",
        "data-idx": String(idx),
        "aria-pressed": active ? "true" : "false",
        "aria-label": item.name + "，佔總時長 " + itemPct + "%，" + item.role
      });
      hit.style.cursor = "pointer";
      hit.addEventListener("click", function () { cur = idx; draw(true); });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cur = idx; draw(true); }
        else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); cur = (idx + 1) % SPANS.length; draw(true); }
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); cur = (idx + SPANS.length - 1) % SPANS.length; draw(true); }
      });
      svg.appendChild(hit);
    });

    // Middle panel: 5 Mandatory Replay Fields (highlighted for selected span)
    var rY = chY + chH + 12;
    var rH = mob ? 124 : 84;
    svg.appendChild(k.S("rect", { x: padX, y: rY, width: W - padX * 2, height: rH, rx: 8, fill: "var(--svg-tint-brown)", stroke: BROWN, "stroke-width": 1.1 }));
    svg.appendChild(T(padX + 12, rY + 21, "可復現回放必鎖 5 欄位（高亮 = 當前 Span 直接寫入）", 11.5, { "font-weight": 700, fill: BROWN }));

    var innerW = W - padX * 2 - 24;
    REPLAY_FIELDS.forEach(function (fld, fi) {
      var pinnedHere = sp.pins.indexOf(fi) >= 0;
      var fx, fy, fw;
      if (mob) {
        var row = fi < 3 ? 0 : 1;
        var col = fi < 3 ? fi : fi - 3;
        var cols = row === 0 ? 3 : 2;
        fw = (innerW - (cols - 1) * 6) / cols;
        fx = padX + 12 + col * (fw + 6);
        fy = rY + 34 + row * 38;
      } else {
        fw = (innerW - 4 * 8) / 5;
        fx = padX + 12 + fi * (fw + 8);
        fy = rY + 36;
      }
      svg.appendChild(k.S("rect", {
        x: fx, y: fy, width: fw, height: 30, rx: 5,
        fill: pinnedHere ? BP : BG, stroke: pinnedHere ? BP : RULE, "stroke-width": pinnedHere ? 1.5 : 1
      }));
      svg.appendChild(T(fx + fw / 2, fy + 19, (pinnedHere ? "● " : "") + fld, 11.5, {
        "text-anchor": "middle", "font-weight": pinnedHere ? 700 : 500, fill: pinnedHere ? "var(--on-accent)" : MUTE
      }));
    });

    // Bottom detail strip
    var botY = rY + rH + 12;
    var botH = H - botY - 8;
    svg.appendChild(k.S("rect", { x: padX, y: botY, width: W - padX * 2, height: botH, rx: 7, fill: "var(--svg-tint-blue)", stroke: RULE, "stroke-width": 1 }));
    if (mob) {
      svg.appendChild(T(padX + 12, botY + 22, sp.name + "：" + sp.role, 11.5, { "font-weight": 700, fill: BP }));
      svg.appendChild(T(padX + 12, botY + 44, sp.logM[0], 11.5, { fill: INK }));
      svg.appendChild(T(padX + 12, botY + 64, sp.logM[1], 11.5, { fill: MUTE }));
    } else {
      svg.appendChild(T(padX + 14, botY + 24, sp.name + "（" + sp.role + "）：" + sp.logD, 12, { fill: INK }));
      svg.appendChild(T(padX + 14, botY + 46, "隱私與成本：後設資料全量保留 + 正文按比例取樣並在入庫前 PII 脫敏；成本按租戶/功能/模型歸因。", 11.5, { fill: MUTE }));
    }

    k.show(svg);
    k.clearStats();
    k.addStat("選中 Span 耗時佔比", sp.mobName + "：" + pct.toFixed(0) + "%（" + sp.dur + " / " + TOTAL + " 示意）");
    k.addStat("本段寫入回放欄位", sp.pins.length + " / 5 項（全鏈路需 5/5 鎖定）");
    k.addStat("隱私留存策略", "後設資料全量 · 正文採樣脫敏");
    k.note.textContent = "點選或用方向鍵遍歷 5 段請求 Span：看每段如何獨立歸因與寫入回放欄位，避免事後無法復現壞回答。";

    if (restoreFocus) {
      var el = svg.querySelector('[data-idx="' + cur + '"]');
      if (el) el.focus();
    }
  }

  draw(false);
  var lastMob = window.innerWidth <= 640;
  window.addEventListener("resize", function () {
    var nowMob = window.innerWidth <= 640;
    if (nowMob !== lastMob) { lastMob = nowMob; draw(false); }
  });
};
