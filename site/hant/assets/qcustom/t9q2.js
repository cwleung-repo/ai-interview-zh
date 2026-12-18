/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: KV Cache Tensor Layout [B, H_kv, L_max, dh] & explicit length pointer across Prefill,
 *   Decode (pos=length), RoPE pos=0 bug, and PagedAttention + K8/V4 quantization,
 *   grounded in knowledge/full/t9.json["t9q2"].
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q2"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  var STATES = [
    {
      id: "prefill",
      shortM: "Prefill寫入",
      shortD: "① Prefill：一次寫入 T=4 個歷史槽位",
      len: 4,
      posUsed: "0, 1, 2, 3（順序因果掩碼）",
      qLen: "T = 4（取末位 logits 取樣）",
      comp: "快取複用：避免後續每步重算字首",
      warn: false,
      descD: "預分配 [B, H_kv, L_max, dh] 存 K 與 V（非 hidden state），並用顯式 length=4 指標記錄寫入位置，不靠 shape 猜。",
      descM1: "每層僅快取 K/V（非 hidden state），",
      descM2: "用顯式 length 指標記寫入位，不靠張量 shape 猜。"
    },
    {
      id: "decode",
      shortM: "Decode單步",
      shortD: "② Decode：只輸 1 token，寫入 length=4 位",
      len: 5,
      posUsed: "pos = 4（必須用絕對位置 length）",
      qLen: "1（僅查全部歷史 K/V，全可見）",
      comp: "單步複雜度 O(T)（無快取退化至 O(T²)）",
      warn: false,
      descD: "Decode 只輸入新 token x[:,-1:]，Q 長度=1 用完即棄不快取，對快取內全部歷史 K/V 做注意力，causal mask 退化為全可見。",
      descM1: "Q 只查當前步用完即棄，不快取 Q；",
      descM2: "單步只寫第 length 位，複雜度從 O(T²) 降回 O(T)。"
    },
    {
      id: "ropebug",
      shortM: "RoPE位置錯位",
      shortD: "③ 常見 Bug：Decode 位置編碼從 0 重算!",
      len: 5,
      posUsed: "錯用 pos = 0（RoPE 誤當句首!）",
      qLen: "1（旋轉角度與歷史槽徹底錯位）",
      comp: "輸出立刻跑偏 / 復讀亂碼（off-by-one）",
      warn: true,
      descD: "變長批次或預分配快取若讓 kernel 靠 shape 猜位置，或 decode 忘了加 length 偏移，RoPE 會把新 token 當句首導致輸出崩壞。",
      descM1: "Decode 忘了傳絕對位置 length 會讓 RoPE 錯位，",
      descM2: "新 token 被當句首旋轉，變長批次最易 off-by-one。"
    },
    {
      id: "paged",
      shortM: "分頁+K8/V4量化",
      shortD: "④ 生產最佳化：PagedAttention 分塊 + 優先保 K",
      len: 5,
      posUsed: "邏輯塊表按需對映物理 Block",
      qLen: "同 System 字首靠引用計數共享塊",
      comp: "K 影響 logit 更敏感 → FP8 或 K8/V4",
      warn: false,
      descD: "PagedAttention 分塊消碎片且結束必釋放；量化時 K 進 attention logit 更敏感，常用 FP8 或 K8/V4。",
      descM1: "PagedAttention 按塊分配消碎片，結束必釋放；",
      descM2: "量化優先保 K 精度（K 進 logit 更敏感，常 K8/V4）。"
    }
  ];

  var SLOTS = ["t0", "t1", "t2", "t3", "t4(新)", "空", "空", "空"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Decode step
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點選 4 個執行階段（或 Tab + 方向鍵）：觀察預分配 KV 槽位、顯式 length 指標、RoPE 錯位故障與分頁量化。";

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

    svg = k.svgBox("KV Cache 預分配佈局、顯式 length 指標與分頁量化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "KV Cache 快取槽位與 length 指標互動圖");

    var cur = STATES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "KV Cache：槽位佈局與位置指標" : "KV Cache 實現機制：預分配張量 [B, H_kv, L_max, dh] × length 指標", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "點 4 個階段，看槽位寫入、RoPE 偏移與分頁" : "點下方 4 個階段，看 Prefill/Decode 如何維護 length 指標並規避 RoPE 錯位與視訊記憶體碎片", 11.5, {
      fill: MUTE
    });

    var btnY = 54, btnH = mob ? 30 : 32, btnGap = 6;
    if (mob) {
      var bwM = (W - 32 - btnGap) / 2;
      STATES.forEach(function (st, idx) {
        var col = idx % 2, row = Math.floor(idx / 2);
        var bx = 16 + col * (bwM + btnGap), by = btnY + row * (btnH + 6);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-st": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    } else {
      var bwD = (W - 32 - btnGap * 3) / 4;
      STATES.forEach(function (st, idx) {
        var bx = 16 + idx * (bwD + btnGap);
        var on = idx === sel;
        var stCol = on ? (st.warn ? BROWN : BP) : RULE;
        var g = k.S("g", {
          role: "button", tabindex: "0", "data-st": st.id,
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
          else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); sel = (idx + 1) % STATES.length; draw(sel); }
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); sel = (idx + STATES.length - 1) % STATES.length; draw(sel); }
        });
        svg.appendChild(g);
        btnEls.push(g);
      });
    }

    var pY = mob ? 126 : 104;
    var pH = mob ? 256 : 216;
    S("rect", { x: 16, y: pY, width: W - 32, height: pH, rx: 6, fill: "var(--bg)", stroke: RULE, "stroke-width": 1.2 });

    // Draw 8 cache slots (L_max = 8 schematic)
    var slotX0 = mob ? 24 : 36;
    var slotGap = 4;
    var slotW = (W - slotX0 * 2 - slotGap * 7) / 8;
    var sY = pY + (mob ? 42 : 44);
    T(slotX0, pY + 23, "預分配 K/V 快取槽（L_max=8 示意，當前有效 length=" + cur.len + "）", 11.5, { fill: INK, "font-weight": "700" });

    for (var si = 0; si < 8; si++) {
      var sx = slotX0 + si * (slotW + slotGap);
      var filled = si < cur.len;
      var isNew = (sel >= 1 && si === 4);
      var isBug = (cur.id === "ropebug" && si === 4);
      var fillC = isBug ? "rgba(138,90,43,0.22)" : (isNew ? "rgba(29,78,216,0.22)" : (filled ? "rgba(29,78,216,0.10)" : "rgba(100,116,139,0.06)"));
      var strC = isBug ? BROWN : (filled ? BP : RULE);
      S("rect", {
        x: sx, y: sY, width: slotW, height: mob ? 42 : 48, rx: 4,
        fill: fillC, stroke: strC, "stroke-width": isNew ? 1.8 : 1,
        "stroke-dasharray": filled ? "none" : "3 3"
      });
      var labelTxt = filled ? (isBug ? "pos0!" : (mob ? "t" + si : SLOTS[si])) : "空";
      T(sx + slotW / 2, sY + (mob ? 25 : 28), labelTxt, 11.5, {
        "text-anchor": "middle", fill: isBug ? BROWN : (filled ? BP : MUTE), "font-weight": filled ? "700" : "400"
      });
    }

    // Length pointer marker below slots
    var ptrX = slotX0 + cur.len * (slotW + slotGap) - slotGap / 2;
    S("line", { x1: ptrX, y1: sY + (mob ? 46 : 52), x2: ptrX, y2: sY + (mob ? 62 : 68), stroke: mainCol, "stroke-width": 1.8 });
    T(ptrX, sY + (mob ? 76 : 82), "↑ length=" + cur.len, 11.5, { "text-anchor": "middle", fill: mainCol, "font-weight": "700" });

    // Details strip inside panel bottom
    if (!mob) {
      var specs = [
        { k: "位置編碼 RoPE", v: cur.posUsed },
        { k: "本步 Q 長度 / 共享", v: cur.qLen },
        { k: "複雜度 / 量化特性", v: cur.comp }
      ];
      var cw = (W - 56 - 16) / 3;
      specs.forEach(function (sp, idx) {
        var cx = 28 + idx * (cw + 8), cy = pY + 144;
        S("rect", { x: cx, y: cy, width: cw, height: 58, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: idx === 0 ? mainCol : RULE });
        T(cx + 10, cy + 20, sp.k, 11.5, { fill: MUTE, "font-weight": "600" });
        T(cx + 10, cy + 43, sp.v, 11.5, { fill: idx === 0 ? mainCol : INK, "font-weight": "700" });
      });
    } else {
      var mSpecs = [
        { k: "位置", v: cur.posUsed },
        { k: "本步Q", v: cur.qLen },
        { k: "收益", v: cur.comp }
      ];
      mSpecs.forEach(function (sp, idx) {
        var sy = pY + 132 + idx * 38;
        S("rect", { x: 24, y: sy, width: W - 48, height: 30, rx: 4, fill: "rgba(100,116,139,0.06)", stroke: idx === 0 ? mainCol : RULE });
        T(32, sy + 19, sp.k + "：" + sp.v.slice(0, 21), 11.5, { fill: idx === 0 ? mainCol : INK, "font-weight": "600" });
      });
    }

    var rY = mob ? 398 : 340;
    var rH = mob ? 108 : 88;
    S("rect", {
      x: 16, y: rY, width: W - 32, height: rH, rx: 5,
      fill: cur.warn ? "rgba(138,90,43,0.08)" : "rgba(29,78,216,0.07)",
      stroke: mainCol, "stroke-width": 1.2
    });
    if (!mob) {
      T(28, rY + 23, "視訊記憶體公式：元素數 = 2 · L · H_kv · dh · B · 層數（長上下文時常超過模型權重本身）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "為什麼不快取 Q：Q 只用於當前 token 查詢用完即棄；K/V 會被之後每個 token 反覆讀取，快取才省重複算。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "公式：2·L·H_kv·dh·B·層數（只存 K/V）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿靠張量 shape 猜長度，易致 RoPE 錯位。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("顯式 length 指標", "length = " + cur.len + " / L_max=8（示意）");
    k.addStat("位置編碼 RoPE", cur.posUsed);
    k.addStat("視訊記憶體與複雜度", cur.comp);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "KV Cache 只快取每層的 K 與 V 投影並用顯式 length 指標驅動 RoPE 絕對位置，將單步 decode 從 O(T²) 降至 O(T)；生產配 PagedAttention 消碎片並優先保 K 量化精度。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
