window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t1q3"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";

  var K = 4;      // 草稿長度，僅作結構示意
  var sel = 2;    // 0..K-1 = 第一個被拒候選；K = 全部接受
  var mob = window.innerWidth <= 640;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點候選格：把它設為第一個被拒位置；點 ＋1 格：k 個全部接受。";

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }

  var cards = [], badges = [], labels = [], hits = [];
  var plusCard, plusNum, plusHint, outG, annG;

  function draw() {
    var NC = K + 1;
    var W = mob ? 360 : 720;
    var H = mob ? 468 : 426;
    var x0 = mob ? 14 : 24;
    var x1 = mob ? W - 14 : W - 24;
    var gx0 = mob ? x0 : 152;          // 桌面左側留出泳道標籤
    var gap = mob ? 6 : 12;
    var cw = (x1 - gx0 - gap * (NC - 1)) / NC;

    function cxs(i) { return gx0 + i * (cw + gap); }
    function ccx(i) { return cxs(i) + cw / 2; }

    var dY = mob ? 114 : 82;
    var dH = mob ? 44 : 56;
    var barY = mob ? 174 : 154;
    var barH = mob ? 58 : 60;
    var oY = mob ? 256 : 222;
    var oH = mob ? 44 : 50;
    var annY = mob ? 320 : 296;
    var boxY = mob ? 352 : 314;
    var boxH = mob ? 78 : 86;
    var footY = mob ? 450 : 414;

    var svg = k.svgBox("投機解碼一輪：draft 序列猜 k 個候選，target 一次前向並行驗證，按拒絕位置決定本輪產出");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "投機解碼一輪：上面 k 個候選由 draft 序列猜出，target 一次前向驗證；點候選格把它設為第一個被拒位置，點 ＋1 格表示全部接受。Tab 聚焦、左右方向鍵切換、Enter 或空格選中。");

    /* 標題與說明 */
    if (mob) {
      svg.appendChild(T(x0, 26, "k 個候選，一次驗證", 17, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(x0, 51, "接受字首 + 1 個 token", 17, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(x0, 74, "一輪 = draft k 步 + target 1 次前向", 12, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(x0, 106, "draft 小模型 · k 步序列（k = 4 示意）", 12.5, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(x0, 248, "本輪產出：接受 + 1", 12.5, { fill: "var(--ink)", "font-weight": 700 }));
    } else {
      svg.appendChild(T(24, 28, "k 個候選，一次驗證：接受字首 + 1 個 token", 18, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(24, 50, "一輪 = draft 序列 k 步 + target 前向 1 次；接受字首決定這一輪產出幾個 token", 12.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(24, 108, "draft 小模型", 13, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(24, 128, "k 步序列（示意）", 11.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(24, 178, "target 模型", 13, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(24, 198, "1 次並行前向", 11.5, { fill: "var(--ink-mute)" }));
      svg.appendChild(T(24, 238, "本輪產出", 13, { fill: "var(--ink)", "font-weight": 700 }));
      svg.appendChild(T(24, 258, "接受 + 1", 11.5, { fill: "var(--ink-mute)" }));
    }

    /* k 個候選：draft 序列猜出，點格子選擇第一個拒絕點 */
    cards = []; badges = []; labels = []; hits = [];
    for (var i = 0; i < K; i++) {
      var yy = dY;
      var g = k.S("g", {});
      svg.appendChild(g);

      var r = k.S("rect", {
        x: cxs(i), y: yy, width: cw, height: dH, rx: 6,
        fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1.2
      });
      g.appendChild(r);

      var bcx = cxs(i) + (mob ? 13 : 16);
      var bcy = yy + (mob ? 13 : 16);
      var br = mob ? 7 : 8.5;
      var b = k.S("circle", { cx: bcx, cy: bcy, r: br, fill: "var(--blueprint)", stroke: "none" });
      g.appendChild(b);
      g.appendChild(T(bcx, bcy + (mob ? 3 : 3.5), String(i + 1), mob ? 9 : 10, {
        "text-anchor": "middle", fill: "#fff", "font-weight": 700
      }));

      var lab = T(ccx(i) + (mob ? 6 : 8), yy + dH - (mob ? 11 : 14), "", mob ? 12 : 13, {
        "text-anchor": "middle", fill: "var(--ink)", "font-weight": 700
      });
      g.appendChild(lab);

      var hit = k.S("rect", {
        x: cxs(i), y: yy, width: cw, height: dH, rx: 6,
        fill: "#000", "fill-opacity": "0.001", cursor: "pointer"
      });
      hit.setAttribute("data-sel", String(i));
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("aria-pressed", "false");
      hit.setAttribute("aria-label", "第 " + (i + 1) + " 個候選：把它設為第一個被拒絕的位置");
      g.appendChild(hit);

      cards.push(r); badges.push(b); labels.push(lab); hits.push(hit);
      bind(hit, i);
    }

    /* 第 k+1 格：全部接受時才出現的額外 token */
    plusCard = k.S("rect", {
      x: cxs(K), y: dY, width: cw, height: dH, rx: 6,
      fill: "transparent", stroke: "var(--rule-soft)", "stroke-width": 1.1, "stroke-dasharray": "4 3"
    });
    svg.appendChild(plusCard);
    plusNum = T(ccx(K), dY + (mob ? 20 : 30), "+1", mob ? 15 : 17, {
      "text-anchor": "middle", fill: "var(--ink-mute)", "font-weight": 700
    });
    svg.appendChild(plusNum);
    plusHint = T(ccx(K), dY + dH - (mob ? 6 : 8), "全接受", 10.5, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    });
    svg.appendChild(plusHint);

    var plusHit = k.S("rect", {
      x: cxs(K), y: dY, width: cw, height: dH, rx: 6,
      fill: "#000", "fill-opacity": "0.001", cursor: "pointer"
    });
    plusHit.setAttribute("data-sel", String(K));
    plusHit.setAttribute("tabindex", "0");
    plusHit.setAttribute("role", "button");
    plusHit.setAttribute("aria-pressed", "false");
    plusHit.setAttribute("aria-label", "全部接受：" + K + " 個候選全部接受，再由 target 採第 " + (K + 1) + " 個 token");
    svg.appendChild(plusHit);
    hits.push(plusHit);
    bind(plusHit, K);

    /* target：一條橫貫 k 個候選的驗證條，強調並行 */
    var barX = cxs(0);
    var barW = cw * K + gap * (K - 1);
    svg.appendChild(k.S("rect", {
      x: barX, y: barY, width: barW, height: barH, rx: 6,
      fill: "rgba(53,83,255,.07)", stroke: "var(--blueprint)", "stroke-width": 1.4
    }));
    var bmid = barX + barW / 2;
    var l1y = barY + (mob ? 17 : 19);
    var l2y = barY + (mob ? 34 : 37);
    var l3y = barY + (mob ? 51 : 55);
    svg.appendChild(T(bmid, l1y, (mob ? "target 1 次前向驗證 " : "1 次並行前向驗證 ") + K + " 個候選", mob ? 11.5 : 13, {
      "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700
    }));
    svg.appendChild(T(bmid, l2y, mob ? "每個位置得到真實分佈" : "每個位置都得到 target 的真實分佈", mob ? 11 : 11.5, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    }));
    svg.appendChild(T(bmid, l3y, "成本 ≈ 1 次普通 decode", mob ? 10.5 : 11.5, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    }));

    /* 本輪產出的 token */
    outG = k.S("g", {});
    svg.appendChild(outG);

    /* 拒絕點之後的去向 */
    annG = k.S("g", {});
    svg.appendChild(annG);

    /* 規則：為什麼分佈不變 */
    svg.appendChild(k.S("rect", {
      x: x0, y: boxY, width: x1 - x0, height: boxH, rx: 4,
      fill: "var(--bg-surface)", stroke: "var(--rule-soft)", "stroke-width": 1
    }));
    svg.appendChild(k.S("rect", {
      x: x0, y: boxY, width: 3, height: boxH, fill: "var(--blueprint)", stroke: "none"
    }));
    var tx = x0 + 14;
    svg.appendChild(T(tx, boxY + 18, "拒絕修正：輸出分佈嚴格不變", mob ? 12.5 : 13, {
      fill: "var(--ink)", "font-weight": 700
    }));
    svg.appendChild(T(tx, boxY + (mob ? 38 : 39), "接受 min(1, p_target / p_draft)", mob ? 11.5 : 12.5, {
      fill: "var(--ink-mute)"
    }));
    svg.appendChild(T(tx, boxY + (mob ? 55 : 58), "拒絕從 max(0, p_target − p_draft) 歸一化重取樣並停止", mob ? 11 : 12.5, {
      fill: "var(--ink-mute)"
    }));
    svg.appendChild(T(tx, boxY + (mob ? 72 : 77), mob ? "所以接受的 token 分佈與直接取樣一致" : "所以接受的 token 與直接從 target 取樣等價，邊緣分佈嚴格不變", mob ? 11 : 12.5, {
      fill: "var(--ink-mute)"
    }));

    svg.appendChild(T(x0, footY, "只計 target 前向次數；draft 的 k 步與驗證開銷未計入", 11, {
      fill: "var(--ink-mute)"
    }));

    k.show(svg);
    update();

    /* ---- 互動 ---- */
    function select(v) {
      v = Math.max(0, Math.min(K, v));
      if (v === sel) return;
      sel = v;
      update();
    }

    function bind(hit, id) {
      hit.addEventListener("click", function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        select(id);
      });
      hit.addEventListener("focus", function () {
        if (sel !== id) select(id);
      });
      hit.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          select(id);
          return;
        }
        var n = -1;
        if (e.key === "ArrowLeft") n = id - 1;
        else if (e.key === "ArrowRight") n = id + 1;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = K;
        if (n >= 0 && n <= K) {
          e.preventDefault();
          select(n);
          hits[n].focus();
        }
      });
    }

    function paintCard(i, st) {
      var r = cards[i], b = badges[i], l = labels[i];
      r.removeAttribute("stroke-dasharray");
      r.style.opacity = "1";
      b.style.opacity = "1";
      if (st === "ok") {
        r.style.fill = "rgba(53,83,255,.14)";
        r.style.stroke = "var(--blueprint)";
        r.style.strokeWidth = "1.6";
        b.style.fill = "var(--blueprint)";
        l.style.fill = "var(--blueprint)";
      } else if (st === "rej") {
        r.style.fill = "rgba(138,90,43,.16)";
        r.style.stroke = "var(--lab-brown-1, #8a5a2b)";
        r.style.strokeWidth = "2.2";
        b.style.fill = "var(--lab-brown-1, #8a5a2b)";
        l.style.fill = "var(--lab-brown-1, #8a5a2b)";
      } else {
        r.style.fill = "transparent";
        r.style.stroke = "var(--ink-mute)";
        r.style.strokeWidth = "1.1";
        r.setAttribute("stroke-dasharray", "4 3");
        r.style.opacity = ".55";
        b.style.fill = "var(--ink-mute)";
        b.style.opacity = ".6";
        l.style.fill = "var(--ink-mute)";
      }
    }

    function paintPlus(on) {
      if (on) {
        plusCard.removeAttribute("stroke-dasharray");
        plusCard.style.fill = "rgba(53,83,255,.14)";
        plusCard.style.stroke = "var(--blueprint)";
        plusCard.style.strokeWidth = "1.8";
        plusNum.style.fill = "var(--blueprint)";
        plusHint.style.fill = "var(--blueprint)";
      } else {
        plusCard.style.fill = "transparent";
        plusCard.style.stroke = "var(--rule-soft)";
        plusCard.style.strokeWidth = "1.1";
        plusCard.setAttribute("stroke-dasharray", "4 3");
        plusNum.style.fill = "var(--ink-mute)";
        plusHint.style.fill = "var(--ink-mute)";
      }
    }

    function addChip(j, st) {
      var x = cxs(j), cx = x + cw / 2;
      if (st === "ok") {
        outG.appendChild(k.S("rect", {
          x: x, y: oY, width: cw, height: oH, rx: 6,
          fill: "rgba(53,83,255,.14)", stroke: "var(--blueprint)", "stroke-width": 1.4
        }));
        outG.appendChild(T(cx, oY + oH / 2 + 4, "接受", mob ? 12 : 13, {
          "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700
        }));
      } else if (st === "corr") {
        outG.appendChild(k.S("rect", {
          x: x, y: oY, width: cw, height: oH, rx: 6,
          fill: "rgba(138,90,43,.16)", stroke: "var(--lab-brown-1, #8a5a2b)", "stroke-width": 1.6
        }));
        outG.appendChild(T(cx, oY + oH / 2 - 4, "修正", mob ? 12 : 13, {
          "text-anchor": "middle", fill: "var(--lab-brown-1, #8a5a2b)", "font-weight": 700
        }));
        outG.appendChild(T(cx, oY + oH / 2 + 13, "p−q", 10.5, {
          "text-anchor": "middle", fill: "var(--lab-brown-1, #8a5a2b)"
        }));
      } else {
        outG.appendChild(k.S("rect", {
          x: x, y: oY, width: cw, height: oH, rx: 6,
          fill: "rgba(53,83,255,.10)", stroke: "var(--blueprint)", "stroke-width": 1.2, "stroke-dasharray": "4 3"
        }));
        outG.appendChild(T(cx, oY + oH / 2 - 4, "額外", 11.5, {
          "text-anchor": "middle", fill: "var(--blueprint)", "font-weight": 700
        }));
        outG.appendChild(T(cx, oY + oH / 2 + 11, "位置 " + (K + 1), 10.5, {
          "text-anchor": "middle", fill: "var(--blueprint)"
        }));
      }
    }

    function addAnn(all, disc) {
      var brown = "var(--lab-brown-1, #8a5a2b)";
      if (all) {
        if (mob) {
          annG.appendChild(T(x0, annY, K + " 個候選全接受 → 位置 " + (K + 1), 12, { fill: "var(--blueprint)", "font-weight": 700 }));
          annG.appendChild(T(x0, annY + 18, "由同一次 target 前向的分佈再採 1 個", 11.5, { fill: "var(--blueprint)" }));
        } else {
          annG.appendChild(T(x0, annY, K + " 個候選全接受 → 第 " + (K + 1) + " 個 token 由同一次 target 前向的分佈再採 1 個", 12.5, { fill: "var(--blueprint)", "font-weight": 700 }));
        }
      } else if (mob) {
        annG.appendChild(T(x0, annY, "第 " + (sel + 1) + " 個候選被拒 → 修正分佈重取樣 1 個", 12, { fill: brown, "font-weight": 700 }));
        annG.appendChild(T(x0, annY + 18, disc > 0 ? "後面 " + disc + " 個候選丟棄，下一輪重新猜" : "沒有後續候選，下一輪重新猜", 11.5, { fill: brown }));
      } else {
        annG.appendChild(T(x0, annY, "第 " + (sel + 1) + " 個候選被拒 → 用修正分佈重取樣 1 個" +
          (disc > 0 ? "；後面 " + disc + " 個候選丟棄，下一輪重新猜" : "；沒有後續候選，下一輪重新猜"), 12.5, { fill: brown, "font-weight": 700 }));
      }
    }

    function update() {
      var all = sel === K;
      var acc = all ? K : sel;
      var commit = acc + 1;
      var disc = all ? 0 : K - sel - 1;

      for (var i = 0; i < K; i++) {
        var st = (all || i < acc) ? "ok" : (i === acc ? "rej" : "drop");
        paintCard(i, st);
        labels[i].textContent = st === "ok" ? "接受" : st === "rej" ? "拒絕" : "丟棄";
        hits[i].setAttribute("aria-pressed", sel === i ? "true" : "false");
      }
      paintPlus(all);
      hits[K].setAttribute("aria-pressed", all ? "true" : "false");

      while (outG.firstChild) outG.removeChild(outG.firstChild);
      for (var j = 0; j < commit; j++) {
        addChip(j, (j === acc && !all) ? "corr" : (j === acc && all ? "plus" : "ok"));
      }

      while (annG.firstChild) annG.removeChild(annG.firstChild);
      addAnn(all, disc);

      k.clearStats();
      k.addStat("第一個拒絕", all ? "無（全接受）" : "第 " + (sel + 1) + " 個候選");
      k.addStat("本輪產出", commit + " 個 token");
      k.addStat("target 前向 / token", "1/" + commit + " ≈ " + (1 / commit).toFixed(2));
      k.addStat("丟棄的候選", disc + " 個");
    }
  }

  draw();
  k.note.textContent = "示意 k = 4：每輪一次 target 前向最多產出 k+1 個 token。這裡只比較 target 前向次數，未計 draft 的 k 步和驗證開銷——接受率低、draft 慢時收益變小甚至為負；大 batch 下 decode 已算力受限，額外的前向會擠佔算力。";

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var m = window.innerWidth <= 640;
      if (m !== mob) { mob = m; draw(); }
    }, 150);
  });
};
