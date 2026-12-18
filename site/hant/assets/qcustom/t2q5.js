window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var MAXR = 4;
  var B = "var(--lab-brown-1, #8a5a2b)";
  var QS = [
    { id: "Q1", short: "甲何時失效", q: "查：甲在什麼條件下失效", obs: "得到：併發高且快取未命中 → 入賬" },
    { id: "Q2", short: "乙是否觸發", q: "用 Q1 的答案作條件：乙是否觸發", obs: "得到：乙的峰值會觸發該條件 → 入賬" },
    { id: "Q3", short: "後果與建議", q: "用 Q1 + Q2 的答案：後果與建議", obs: "得到：限制成立，需要限流 → 入賬" }
  ];

  var picks = [];
  var covered = [false, false, false];
  var outcome = null; /* null | ok | premature | degraded */
  var focusSel = null;
  var currentSvg = null;
  var mob = window.innerWidth <= 640;
  var lastMob = mob;

  var sub = k.host && k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點一條子問題 = 你決定下一跳；每輪 1 次檢索（情景示意）。";
  k.note.textContent = "點賬本里的子問題跑下一輪：Q1 無前置，Q2/Q3 要用上一跳答案作條件；覆蓋滿 3/3 再生成。注意每多跑一輪，下一輪要重讀的上下文就多 2 格。這類多跳核對才值得引入迴圈，單篇 FAQ 一輪就夠；子問題與輪數上限 4 均為示意。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    t.style.setProperty("pointer-events", "none");
    return t;
  }

  function cov() {
    var n = 0;
    for (var i = 0; i < 3; i++) if (covered[i]) n++;
    return n;
  }
  function lastPick() { return picks.length ? picks[picks.length - 1] : null; }
  function attempted(qi) {
    for (var i = 0; i < picks.length; i++) if (picks[i].q === qi) return true;
    return false;
  }
  function readTotal() { var r = picks.length; return r * (r + 1); }
  function validNow(qi) {
    if (covered[qi]) return false;
    if (qi === 0) return true;
    if (qi === 1) return covered[0];
    return covered[0] && covered[1];
  }
  function capped() { return picks.length >= MAXR; }

  function run(qi) {
    if (outcome || capped()) return;
    var kind = covered[qi] ? "dup" : (validNow(qi) ? "valid" : "weak");
    if (kind === "valid") covered[qi] = true;
    picks.push({ q: qi, kind: kind });
    if (capped() && cov() < 3) outcome = "degraded";
    focusSel = (outcome || capped()) ? '[data-act="primary"]' : '[data-q="' + qi + '"]';
    draw();
  }

  function primary() {
    if (outcome) {
      picks = []; covered = [false, false, false]; outcome = null;
      focusSel = '[data-q="0"]';
      draw();
      return;
    }
    outcome = cov() === 3 ? "ok" : "premature";
    focusSel = '[data-act="primary"]';
    draw();
  }

  function statusText() {
    var c = cov(), lp = lastPick();
    if (outcome === "ok") return "已生成 · 覆蓋 3/3 · 引用落回賬本";
    if (outcome === "premature") return "過早收斂 · 覆蓋 " + c + "/3 就生成";
    if (outcome === "degraded") return "已降級 · " + MAXR + " 輪覆蓋 " + c + "/3，帶缺口生成";
    if (!picks.length) return "尚未檢索 · 覆蓋 0/3 · 先選一條子問題";
    var tail = lp && lp.kind === "dup" ? "迴圈檢索" : lp && lp.kind === "weak" ? "無效檢索" : c === 3 ? "可以生成" : "繼續檢索";
    return "第 " + picks.length + " 輪後 · 覆蓋 " + c + "/3 · " + tail;
  }

  function statusColor() {
    var c = cov(), lp = lastPick();
    if (outcome === "ok" || (!outcome && c === 3)) return "var(--blueprint)";
    if (outcome) return B;
    if (lp && (lp.kind === "dup" || lp.kind === "weak")) return B;
    return "var(--ink)";
  }

  function gateLine() {
    var c = cov();
    if (outcome === "ok") return "生成時逐條引用；賬本仍是可檢查的日誌。";
    if (outcome === "premature") return "缺口無片段支援，答案只能靠猜：過早收斂。";
    if (outcome === "degraded") return "已達最大輪數：走降級路徑，標註未核實項。";
    if (c === 3) return "3 條都有片段支援：可以進入生成。";
    return "缺口 " + (3 - c) + " 條：沒有片段支援的子問題不能生成。";
  }

  function insight() {
    var c = cov(), lp = lastPick();
    if (outcome === "ok") return "生成時逐條引用賬本，不再檢索。";
    if (outcome === "premature") return "覆蓋不滿就生成：缺口沒有片段支援，答案只能靠猜。";
    if (outcome === "degraded") return "4 輪到頂仍未覆蓋：帶缺口生成，並標註未核實項。";
    if (lp && lp.kind === "dup") return "換措辭重查同一子問題：結果一樣，覆蓋沒變，白燒一輪。";
    if (lp && lp.kind === "weak") return "缺上一跳的答案，檢索少了關鍵約束，只拿到泛泛資料。";
    if (c === 3) return "3 條都有片段支援：滿足判據，可以生成。";
    if (picks.length) return "下一跳的條件來自上一輪答案；仍缺 " + (3 - c) + " 條，繼續。";
    return "先查 Q1：它沒有前置條件，答案會成為 Q2 的檢索條件。";
  }

  function queryOf(p) {
    if (!p) return "";
    if (p.kind === "dup") return "換措辭重查 " + QS[p.q].id + "：" + QS[p.q].short;
    if (p.kind === "weak") return p.q === 1 ? "直接查乙的部署引數（沒有 Q1 條件）" : "直接查後果與建議（缺前兩跳）";
    return QS[p.q].q;
  }
  function obsOf(p) {
    if (!p) return "";
    if (p.kind === "dup") return "結果相同，覆蓋沒變 → 迴圈檢索";
    if (p.kind === "weak") return "泛泛資料，對不上條件 → 不入賬";
    return QS[p.q].obs;
  }

  function rowAria(qi) {
    if (outcome) return QS[qi].id + " " + QS[qi].short + "：本輪已結束，可點重來";
    if (capped() && cov() === 3) return QS[qi].id + "：" + MAXR + " 輪上限已到，點生成並引用";
    if (covered[qi]) return "重查 " + QS[qi].id + "（覆蓋不變，算迴圈檢索）";
    if (qi === 0) return "查 Q1：甲何時失效（無前置條件）";
    if (qi === 1 && covered[0]) return "查 Q2：乙是否觸發，用 Q1 的答案作條件";
    if (qi === 1) return "查 Q2：缺 Q1 的答案，只會得到泛泛資料";
    if (covered[0] && covered[1]) return "查 Q3：後果與建議，用 Q1 + Q2 的答案";
    return "查 Q3：缺前兩跳條件，只會得到泛泛資料";
  }

  function ringOn(el) {
    el.setAttribute("stroke", "var(--ink)");
    el.setAttribute("stroke-width", "1.3");
    el.setAttribute("stroke-dasharray", "4 3");
  }
  function ringOff(el) {
    el.setAttribute("stroke", "none");
  }
  function moveFocus(n) {
    if (n < 0 || n > 2 || !currentSvg) return;
    var el = currentSvg.querySelector('[data-q="' + n + '"]');
    if (el && el.focus) el.focus();
  }

  function bindRow(hit, qi) {
    hit.addEventListener("click", function () { run(qi); });
    hit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); run(qi); return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault(); moveFocus(qi + 1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault(); moveFocus(qi - 1);
      }
    });
    hit.addEventListener("focus", function () { ringOn(hit); });
    hit.addEventListener("blur", function () { ringOff(hit); });
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 516 : 432;
    var c = cov(), R = picks.length, lp = lastPick();
    var disabled = outcome !== null || capped();

    var svg = k.svgBox("證據賬本互動圖：選擇子問題，檢視賬本覆蓋與上下文重讀");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    currentSvg = svg;

    /* ---------------- header ---------------- */
    svg.appendChild(T(14, 25, "證據賬本：多跳核對，覆蓋滿才生成", mob ? 16 : 17, {
      fill: "var(--ink)", "font-weight": 700
    }));
    svg.appendChild(T(14, 44, "點一條子問題 = 你決定下一跳；每輪 1 次檢索（情景示意）", 11, {
      fill: "var(--ink-mute)"
    }));
    if (mob) {
      svg.appendChild(T(12, 61, "主問題（示意）：甲的限制，在乙的部署下還成立嗎？", 11, {
        fill: "var(--ink)"
      }));
    }
    svg.appendChild(T(14, mob ? 81 : 66, statusText(), mob ? 12.5 : 13, {
      fill: statusColor(), "font-weight": 700
    }));

    var LX = mob ? 12 : 356;
    var rightX = mob ? 344 : 704;
    var cw = mob ? 40 : 42;
    var cellX0 = LX + 144;

    if (mob) {
      svg.appendChild(k.S("line", { x1: 12, y1: 92, x2: 348, y2: 92, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    } else {
      svg.appendChild(T(14, 88, "輪次記錄：plan → act → observe", 11.5, {
        fill: "var(--ink)", "font-weight": 700
      }));
      svg.appendChild(k.S("line", { x1: 350, y1: 78, x2: 350, y2: 404, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    }

    /* ---------------- ledger ---------------- */
    if (mob) {
      svg.appendChild(T(12, 102, "外部賬本 · 觀察寫這裡，不佔上下文", 11, {
        fill: "var(--ink)", "font-weight": 700
      }));
    } else {
      svg.appendChild(T(356, 88, "主問題（示意）：甲的限制，在乙的部署下還成立嗎？", 12, {
        fill: "var(--ink)", "font-weight": 700
      }));
      svg.appendChild(T(356, 106, "外部賬本 · 每輪觀察寫這裡，不佔上下文", 11, {
        fill: "var(--ink)", "font-weight": 700
      }));
    }
    var colY = mob ? 121 : 123;
    for (var ci = 0; ci < MAXR; ci++) {
      svg.appendChild(T(cellX0 + ci * cw + cw / 2, colY, "R" + (ci + 1), 11, {
        "text-anchor": "middle", fill: "var(--ink-mute)", "font-weight": 700
      }));
    }
    svg.appendChild(k.S("line", {
      x1: mob ? 12 : 356, y1: colY + 7, x2: rightX, y2: colY + 7,
      stroke: "var(--rule-soft)", "stroke-width": 1
    }));

    var rowY0 = mob ? 133 : 135, rh = 34;
    for (var qi = 0; qi < 3; qi++) {
      var ry = rowY0 + qi * rh;
      svg.appendChild(T(mob ? 12 : 356, ry + 13, QS[qi].id + " · " + QS[qi].short, 11.5, {
        fill: "var(--ink)", "font-weight": covered[qi] ? 700 : 400
      }));
      svg.appendChild(T(mob ? 12 : 356, ry + 28, qi === 0 ? "無前置" : qi === 1 ? "依賴 Q1 的答案" : "依賴 Q1 + Q2", 11, {
        fill: "var(--ink-mute)"
      }));

      for (var ri = 0; ri < MAXR; ri++) {
        var px = cellX0 + ri * cw;
        var pk = picks[ri] && picks[ri].q === qi ? picks[ri] : null;
        var cellAttrs = {
          x: px + 2, y: ry + 2, width: cw - 4, height: rh - 4,
          fill: "transparent", stroke: "var(--rule-soft)", "stroke-width": 1,
          "stroke-dasharray": pk ? (pk.kind === "valid" ? "none" : "2 2") : "2 3"
        };
        if (pk && pk.kind === "valid") {
          cellAttrs.fill = "var(--blueprint)";
          cellAttrs.opacity = 0.1;
          cellAttrs.stroke = "var(--blueprint)";
        }
        svg.appendChild(k.S("rect", cellAttrs));
        if (pk) {
          svg.appendChild(T(px + cw / 2, ry + rh / 2 + 4,
            pk.kind === "valid" ? "✓" : pk.kind === "dup" ? "重" : "△",
            pk.kind === "valid" ? 13 : 11, {
              "text-anchor": "middle",
              fill: pk.kind === "valid" ? "var(--blueprint)" : B,
              "font-weight": 700
            }));
        }
      }
      var att = attempted(qi);
      svg.appendChild(T(rightX, ry + rh / 2 + 4, covered[qi] ? "有據" : att ? "缺" : "待查", 11, {
        "text-anchor": "end",
        fill: covered[qi] ? "var(--blueprint)" : att ? B : "var(--ink-mute)",
        "font-weight": covered[qi] ? 700 : 400
      }));

      var hit = k.S("rect", {
        x: (mob ? 12 : 356) - 4, y: ry, width: rightX - ((mob ? 12 : 356) - 4), height: rh,
        fill: "transparent", "pointer-events": "all"
      });
      hit.setAttribute("data-q", qi);
      hit.setAttribute("role", "button");
      hit.setAttribute("aria-pressed", covered[qi] ? "true" : "false");
      hit.setAttribute("aria-label", rowAria(qi));
      hit.style.cursor = disabled ? "default" : "pointer";
      if (disabled) {
        hit.setAttribute("aria-disabled", "true");
      } else {
        hit.setAttribute("tabindex", "0");
        hit.addEventListener("mouseenter", function () {
          hit.style.fill = "var(--blueprint-tint)";
        });
        hit.addEventListener("mouseleave", function () {
          hit.style.fill = "transparent";
        });
      }
      bindRow(hit, qi);
      svg.appendChild(hit);
    }

    svg.appendChild(T(mob ? 12 : 356, mob ? 248 : 252,
      "✓ 入賬　重 = 迴圈檢索　△ 缺約束（泛泛資料）", 11, { fill: "var(--ink-mute)" }));

    /* ---------------- context re-read bars ---------------- */
    var chY = mob ? 268 : 274;
    svg.appendChild(T(mob ? 12 : 356, chY,
      mob ? "上下文：每輪重讀（格，示意）" : "上下文：每輪重讀累積內容（格，示意）",
      11, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(rightX, chY, "累計 " + readTotal() + " 格", 11, {
      "text-anchor": "end", fill: "var(--blueprint)", "font-weight": 700
    }));
    svg.appendChild(T(mob ? 12 : 356, chY + 15,
      "第 r 輪讀 2r 格（主問題常駐 + 每輪 q/obs 各 1 格）", 11, { fill: "var(--ink-mute)" }));

    var baseY = mob ? 356 : 382;
    var unit = mob ? 8 : 9;
    var bw = mob ? 34 : 38;
    var gap = mob ? 24 : 26;
    var span = 4 * bw + 3 * gap;
    var startX = mob ? (W - span) / 2 : LX + (350 - span) / 2;
    svg.appendChild(k.S("line", {
      x1: startX - 6, y1: baseY, x2: startX + span + 6, y2: baseY,
      stroke: "var(--ink)", "stroke-width": 1
    }));
    for (var bi = 0; bi < MAXR; bi++) {
      var bx = startX + bi * (bw + gap);
      var blocks = 2 * (bi + 1);
      var bh = blocks * unit;
      if (bi < R) {
        for (var u = 0; u < blocks; u++) {
          svg.appendChild(k.S("rect", {
            x: bx, y: baseY - (u + 1) * unit + 1, width: bw, height: unit - 2,
            fill: "var(--blueprint)", opacity: 0.16, stroke: "none"
          }));
        }
        svg.appendChild(k.S("rect", {
          x: bx, y: baseY - bh, width: bw, height: bh,
          fill: "none", stroke: "var(--blueprint)", "stroke-width": 1, opacity: 0.5
        }));
        if (mob) {
          svg.appendChild(T(bx + bw + 4, baseY - bh / 2 + 3, String(blocks), 10, {
            "text-anchor": "start", fill: "var(--blueprint)", "font-weight": 700
          }));
        } else {
          svg.appendChild(T(bx + bw / 2, baseY - bh - 4, String(blocks), 10, {
            "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700
          }));
        }
      } else {
        svg.appendChild(k.S("rect", {
          x: bx, y: baseY - bh, width: bw, height: bh,
          fill: "none", stroke: "var(--rule-soft)", "stroke-width": 1,
          "stroke-dasharray": "2 3", opacity: 0.7
        }));
      }
      svg.appendChild(T(bx + bw / 2, baseY + 14, "R" + (bi + 1), 10, {
        "text-anchor": "middle", fill: "var(--ink-mute)"
      }));
    }

    /* ---------------- round detail ---------------- */
    if (mob) {
      svg.appendChild(T(12, 392, picks.length ? "最近一輪 · R" + picks.length : "輪次記錄", 11, {
        fill: "var(--ink)", "font-weight": 700
      }));
      if (lp) {
        svg.appendChild(T(12, 409, queryOf(lp), 11, { fill: "var(--ink)" }));
        svg.appendChild(T(12, 425, obsOf(lp), 11, {
          fill: lp.kind === "valid" ? "var(--blueprint)" : B
        }));
      } else {
        svg.appendChild(T(12, 409, "還沒檢索：先點賬本里的 Q1 / Q2 / Q3", 11, { fill: "var(--ink)" }));
        svg.appendChild(T(12, 425, "Q1 無前置；Q2、Q3 缺前置時只會查到泛泛資料", 10, {
          fill: "var(--ink-mute)"
        }));
      }
    } else {
      var slotY = 102;
      for (var si = 0; si < MAXR; si++) {
        var py = slotY + si * 52;
        var sp = picks[si] || null;
        var badgeFill = !sp ? "var(--bg-surface)" : sp.kind === "valid" ? "var(--blueprint)" : "transparent";
        var badgeStroke = !sp ? "var(--rule-soft)" : sp.kind === "valid" ? "var(--blueprint)" : B;
        var badgeText = !sp ? "var(--ink-mute)" : sp.kind === "valid" ? "var(--bg)" : B;
        svg.appendChild(k.S("circle", {
          cx: 28, cy: py + 17, r: 10.5, fill: badgeFill, stroke: badgeStroke,
          "stroke-width": 1, "stroke-dasharray": !sp ? "2 3" : "none"
        }));
        svg.appendChild(T(28, py + 21, "R" + (si + 1), 11, {
          "text-anchor": "middle", fill: badgeText, "font-weight": 700
        }));
        var conn = k.S("line", {
          x1: 28, y1: py + 28, x2: 28, y2: py + 51,
          stroke: "var(--rule-soft)", "stroke-width": 1
        });
        svg.appendChild(conn);
        if (sp) {
          svg.appendChild(T(46, py + 14, queryOf(sp), 11.5, { fill: "var(--ink)" }));
          svg.appendChild(T(46, py + 32, obsOf(sp), 11, {
            fill: sp.kind === "valid" ? "var(--blueprint)" : B
          }));
        } else {
          svg.appendChild(T(46, py + 14,
            si === picks.length && !outcome
              ? (c === 3 ? "覆蓋已滿：點下方生成" : "下一輪：從賬本選一條子問題")
              : outcome ? "未執行" : "待執行",
            11, { fill: "var(--ink-mute)" }));
        }
      }
    }

    /* ---------------- evidence gate ---------------- */
    if (mob) {
      svg.appendChild(k.S("line", { x1: 12, y1: 438, x2: 348, y2: 438, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    } else {
      svg.appendChild(k.S("line", { x1: 14, y1: 318, x2: 344, y2: 318, stroke: "var(--rule-soft)", "stroke-width": 1, "stroke-dasharray": "4 3" }));
    }
    var gateY = mob ? 448 : 336;
    svg.appendChild(T(mob ? 12 : 14, gateY, "證據充分性判據：覆蓋 " + c + " / 3 · " + (c === 3 ? "滿足" : "未滿足"), 11.5, {
      fill: c === 3 ? "var(--blueprint)" : (outcome ? B : "var(--ink)"), "font-weight": 700
    }));
    svg.appendChild(T(rightX, gateY, "上限 " + MAXR + " 輪（示意）", 10, {
      "text-anchor": "end", fill: "var(--ink-mute)"
    }));
    if (!mob) {
      svg.appendChild(T(14, 352, gateLine(), 11, { fill: outcome ? B : "var(--ink-mute)" }));
    }

    var by = mob ? 456 : 360, bh = mob ? 34 : 36;
    var bx = mob ? 12 : 14, bw2 = mob ? 336 : 330;
    var btnFill = outcome ? "transparent" : c === 3 ? "var(--blueprint)" : "transparent";
    var btnStroke = outcome ? "var(--blueprint)" : c === 3 ? "var(--blueprint)" : B;
    var btnText = outcome ? "var(--blueprint)" : c === 3 ? "var(--bg)" : B;
    svg.appendChild(k.S("rect", {
      x: bx, y: by, width: bw2, height: bh, rx: 2,
      fill: btnFill, stroke: btnStroke, "stroke-width": 1.4
    }));
    svg.appendChild(T(bx + bw2 / 2, by + (mob ? 21 : 23),
      outcome ? "重來" : c === 3 ? "生成並引用（3 / 3 有據）" : "強行生成（缺口無引用）",
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: btnText, "font-weight": 700 }));

    var phit = k.S("rect", {
      x: bx, y: by, width: bw2, height: bh, fill: "transparent", "pointer-events": "all"
    });
    phit.setAttribute("data-act", "primary");
    phit.setAttribute("role", "button");
    phit.setAttribute("tabindex", "0");
    phit.setAttribute("aria-pressed", outcome === "ok" ? "true" : "false");
    phit.setAttribute("aria-label", outcome ? "重來：清空賬本與輪次" :
      c === 3 ? "生成並引用：3 條子問題都有片段支援" :
      "強行生成：覆蓋 " + c + " / 3，缺口沒有引用，會過早收斂");
    phit.style.cursor = "pointer";
    phit.addEventListener("click", primary);
    phit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault(); primary();
      }
    });
    phit.addEventListener("focus", function () { ringOn(phit); });
    phit.addEventListener("blur", function () { ringOff(phit); });
    svg.appendChild(phit);

    /* ---------------- dynamic takeaway ---------------- */
    svg.appendChild(T(mob ? 12 : 14, mob ? 502 : 418, insight(), 11, {
      fill: outcome ? B : c === 3 ? "var(--blueprint)" : "var(--ink-mute)"
    }));

    svg.setAttribute("aria-label",
      "證據賬本互動圖：" + (R ? "第 " + R + " 輪" : "尚未檢索") + "，覆蓋 " + c + "/3。" + insight());

    k.show(svg);
    k.clearStats();
    k.addStat("賬本覆蓋", c + " / 3");
    k.addStat("已用輪數", R + " / " + MAXR);
    k.addStat("累計重讀", readTotal() + " 格");
    k.addStat("判定", outcome === "ok" ? "已生成" :
      outcome === "premature" ? "過早收斂" :
      outcome === "degraded" ? "已降級" :
      R === 0 ? "待檢索" : c === 3 ? "可生成" : "繼續檢索");

    if (focusSel) {
      var fe = svg.querySelector(focusSel);
      if (fe && fe.focus) {
        try { fe.focus({ preventScroll: true }); } catch (er) { fe.focus(); }
      }
      focusSel = null;
    }
  }

  draw();

  function relayout() {
    var now = window.innerWidth <= 640;
    if (now !== lastMob) {
      lastMob = now;
      draw();
    }
  }
  window.addEventListener("resize", relayout);
  if (window.ResizeObserver) {
    new window.ResizeObserver(relayout).observe(k.stage);
  }
};
