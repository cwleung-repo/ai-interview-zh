window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q5"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var MAXR = 4;
  var B = "var(--lab-brown-1, #8a5a2b)";
  var QS = [
    { id: "Q1", short: "甲何时失效", q: "查：甲在什么条件下失效", obs: "得到：并发高且缓存未命中 → 入账" },
    { id: "Q2", short: "乙是否触发", q: "用 Q1 的答案作条件：乙是否触发", obs: "得到：乙的峰值会触发该条件 → 入账" },
    { id: "Q3", short: "后果与建议", q: "用 Q1 + Q2 的答案：后果与建议", obs: "得到：限制成立，需要限流 → 入账" }
  ];

  var picks = [];
  var covered = [false, false, false];
  var outcome = null; /* null | ok | premature | degraded */
  var focusSel = null;
  var currentSvg = null;
  var mob = window.innerWidth <= 640;
  var lastMob = mob;

  var sub = k.host && k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点一条子问题 = 你决定下一跳；每轮 1 次检索（情景示意）。";
  k.note.textContent = "点账本里的子问题跑下一轮：Q1 无前置，Q2/Q3 要用上一跳答案作条件；覆盖满 3/3 再生成。注意每多跑一轮，下一轮要重读的上下文就多 2 格。这类多跳核对才值得引入循环，单篇 FAQ 一轮就够；子问题与轮数上限 4 均为示意。";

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
    if (outcome === "ok") return "已生成 · 覆盖 3/3 · 引用落回账本";
    if (outcome === "premature") return "过早收敛 · 覆盖 " + c + "/3 就生成";
    if (outcome === "degraded") return "已降级 · " + MAXR + " 轮覆盖 " + c + "/3，带缺口生成";
    if (!picks.length) return "尚未检索 · 覆盖 0/3 · 先选一条子问题";
    var tail = lp && lp.kind === "dup" ? "循环检索" : lp && lp.kind === "weak" ? "无效检索" : c === 3 ? "可以生成" : "继续检索";
    return "第 " + picks.length + " 轮后 · 覆盖 " + c + "/3 · " + tail;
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
    if (outcome === "ok") return "生成时逐条引用；账本仍是可检查的日志。";
    if (outcome === "premature") return "缺口无片段支持，答案只能靠猜：过早收敛。";
    if (outcome === "degraded") return "已达最大轮数：走降级路径，标注未核实项。";
    if (c === 3) return "3 条都有片段支持：可以进入生成。";
    return "缺口 " + (3 - c) + " 条：没有片段支持的子问题不能生成。";
  }

  function insight() {
    var c = cov(), lp = lastPick();
    if (outcome === "ok") return "生成时逐条引用账本，不再检索。";
    if (outcome === "premature") return "覆盖不满就生成：缺口没有片段支持，答案只能靠猜。";
    if (outcome === "degraded") return "4 轮到顶仍未覆盖：带缺口生成，并标注未核实项。";
    if (lp && lp.kind === "dup") return "换措辞重查同一子问题：结果一样，覆盖没变，白烧一轮。";
    if (lp && lp.kind === "weak") return "缺上一跳的答案，检索少了关键约束，只拿到泛泛资料。";
    if (c === 3) return "3 条都有片段支持：满足判据，可以生成。";
    if (picks.length) return "下一跳的条件来自上一轮答案；仍缺 " + (3 - c) + " 条，继续。";
    return "先查 Q1：它没有前置条件，答案会成为 Q2 的检索条件。";
  }

  function queryOf(p) {
    if (!p) return "";
    if (p.kind === "dup") return "换措辞重查 " + QS[p.q].id + "：" + QS[p.q].short;
    if (p.kind === "weak") return p.q === 1 ? "直接查乙的部署参数（没有 Q1 条件）" : "直接查后果与建议（缺前两跳）";
    return QS[p.q].q;
  }
  function obsOf(p) {
    if (!p) return "";
    if (p.kind === "dup") return "结果相同，覆盖没变 → 循环检索";
    if (p.kind === "weak") return "泛泛资料，对不上条件 → 不入账";
    return QS[p.q].obs;
  }

  function rowAria(qi) {
    if (outcome) return QS[qi].id + " " + QS[qi].short + "：本轮已结束，可点重来";
    if (capped() && cov() === 3) return QS[qi].id + "：" + MAXR + " 轮上限已到，点生成并引用";
    if (covered[qi]) return "重查 " + QS[qi].id + "（覆盖不变，算循环检索）";
    if (qi === 0) return "查 Q1：甲何时失效（无前置条件）";
    if (qi === 1 && covered[0]) return "查 Q2：乙是否触发，用 Q1 的答案作条件";
    if (qi === 1) return "查 Q2：缺 Q1 的答案，只会得到泛泛资料";
    if (covered[0] && covered[1]) return "查 Q3：后果与建议，用 Q1 + Q2 的答案";
    return "查 Q3：缺前两跳条件，只会得到泛泛资料";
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

    var svg = k.svgBox("证据账本互动图：选择子问题，查看账本覆盖与上下文重读");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    currentSvg = svg;

    /* ---------------- header ---------------- */
    svg.appendChild(T(14, 25, "证据账本：多跳核对，覆盖满才生成", mob ? 16 : 17, {
      fill: "var(--ink)", "font-weight": 700
    }));
    svg.appendChild(T(14, 44, "点一条子问题 = 你决定下一跳；每轮 1 次检索（情景示意）", 11, {
      fill: "var(--ink-mute)"
    }));
    if (mob) {
      svg.appendChild(T(12, 61, "主问题（示意）：甲的限制，在乙的部署下还成立吗？", 11, {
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
      svg.appendChild(T(14, 88, "轮次记录：plan → act → observe", 11.5, {
        fill: "var(--ink)", "font-weight": 700
      }));
      svg.appendChild(k.S("line", { x1: 350, y1: 78, x2: 350, y2: 404, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    }

    /* ---------------- ledger ---------------- */
    if (mob) {
      svg.appendChild(T(12, 102, "外部账本 · 观察写这里，不占上下文", 11, {
        fill: "var(--ink)", "font-weight": 700
      }));
    } else {
      svg.appendChild(T(356, 88, "主问题（示意）：甲的限制，在乙的部署下还成立吗？", 12, {
        fill: "var(--ink)", "font-weight": 700
      }));
      svg.appendChild(T(356, 106, "外部账本 · 每轮观察写这里，不占上下文", 11, {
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
      svg.appendChild(T(mob ? 12 : 356, ry + 28, qi === 0 ? "无前置" : qi === 1 ? "依赖 Q1 的答案" : "依赖 Q1 + Q2", 11, {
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
      svg.appendChild(T(rightX, ry + rh / 2 + 4, covered[qi] ? "有据" : att ? "缺" : "待查", 11, {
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
      "✓ 入账　重 = 循环检索　△ 缺约束（泛泛资料）", 11, { fill: "var(--ink-mute)" }));

    /* ---------------- context re-read bars ---------------- */
    var chY = mob ? 268 : 274;
    svg.appendChild(T(mob ? 12 : 356, chY,
      mob ? "上下文：每轮重读（格，示意）" : "上下文：每轮重读累积内容（格，示意）",
      11, { fill: "var(--ink)", "font-weight": 700 }));
    svg.appendChild(T(rightX, chY, "累计 " + readTotal() + " 格", 11, {
      "text-anchor": "end", fill: "var(--blueprint)", "font-weight": 700
    }));
    svg.appendChild(T(mob ? 12 : 356, chY + 15,
      "第 r 轮读 2r 格（主问题常驻 + 每轮 q/obs 各 1 格）", 11, { fill: "var(--ink-mute)" }));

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
      svg.appendChild(T(12, 392, picks.length ? "最近一轮 · R" + picks.length : "轮次记录", 11, {
        fill: "var(--ink)", "font-weight": 700
      }));
      if (lp) {
        svg.appendChild(T(12, 409, queryOf(lp), 11, { fill: "var(--ink)" }));
        svg.appendChild(T(12, 425, obsOf(lp), 11, {
          fill: lp.kind === "valid" ? "var(--blueprint)" : B
        }));
      } else {
        svg.appendChild(T(12, 409, "还没检索：先点账本里的 Q1 / Q2 / Q3", 11, { fill: "var(--ink)" }));
        svg.appendChild(T(12, 425, "Q1 无前置；Q2、Q3 缺前置时只会查到泛泛资料", 10, {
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
              ? (c === 3 ? "覆盖已满：点下方生成" : "下一轮：从账本选一条子问题")
              : outcome ? "未执行" : "待执行",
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
    svg.appendChild(T(mob ? 12 : 14, gateY, "证据充分性判据：覆盖 " + c + " / 3 · " + (c === 3 ? "满足" : "未满足"), 11.5, {
      fill: c === 3 ? "var(--blueprint)" : (outcome ? B : "var(--ink)"), "font-weight": 700
    }));
    svg.appendChild(T(rightX, gateY, "上限 " + MAXR + " 轮（示意）", 10, {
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
      outcome ? "重来" : c === 3 ? "生成并引用（3 / 3 有据）" : "强行生成（缺口无引用）",
      mob ? 11.5 : 12, { "text-anchor": "middle", fill: btnText, "font-weight": 700 }));

    var phit = k.S("rect", {
      x: bx, y: by, width: bw2, height: bh, fill: "transparent", "pointer-events": "all"
    });
    phit.setAttribute("data-act", "primary");
    phit.setAttribute("role", "button");
    phit.setAttribute("tabindex", "0");
    phit.setAttribute("aria-pressed", outcome === "ok" ? "true" : "false");
    phit.setAttribute("aria-label", outcome ? "重来：清空账本与轮次" :
      c === 3 ? "生成并引用：3 条子问题都有片段支持" :
      "强行生成：覆盖 " + c + " / 3，缺口没有引用，会过早收敛");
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
      "证据账本互动图：" + (R ? "第 " + R + " 轮" : "尚未检索") + "，覆盖 " + c + "/3。" + insight());

    k.show(svg);
    k.clearStats();
    k.addStat("账本覆盖", c + " / 3");
    k.addStat("已用轮数", R + " / " + MAXR);
    k.addStat("累计重读", readTotal() + " 格");
    k.addStat("判定", outcome === "ok" ? "已生成" :
      outcome === "premature" ? "过早收敛" :
      outcome === "degraded" ? "已降级" :
      R === 0 ? "待检索" : c === 3 ? "可生成" : "继续检索");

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
