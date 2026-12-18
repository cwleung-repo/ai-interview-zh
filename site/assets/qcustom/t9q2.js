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
      shortM: "Prefill写入",
      shortD: "① Prefill：一次写入 T=4 个历史槽位",
      len: 4,
      posUsed: "0, 1, 2, 3（顺序因果掩码）",
      qLen: "T = 4（取末位 logits 采样）",
      comp: "缓存复用：避免后续每步重算前缀",
      warn: false,
      descD: "预分配 [B, H_kv, L_max, dh] 存 K 与 V（非 hidden state），并用显式 length=4 指针记录写入位置，不靠 shape 猜。",
      descM1: "每层仅缓存 K/V（非 hidden state），",
      descM2: "用显式 length 指针记写入位，不靠张量 shape 猜。"
    },
    {
      id: "decode",
      shortM: "Decode单步",
      shortD: "② Decode：只输 1 token，写入 length=4 位",
      len: 5,
      posUsed: "pos = 4（必须用绝对位置 length）",
      qLen: "1（仅查全部历史 K/V，全可见）",
      comp: "单步复杂度 O(T)（无缓存退化至 O(T²)）",
      warn: false,
      descD: "Decode 只输入新 token x[:,-1:]，Q 长度=1 用完即弃不缓存，对缓存内全部历史 K/V 做注意力，causal mask 退化为全可见。",
      descM1: "Q 只查当前步用完即弃，不缓存 Q；",
      descM2: "单步只写第 length 位，复杂度从 O(T²) 降回 O(T)。"
    },
    {
      id: "ropebug",
      shortM: "RoPE位置错位",
      shortD: "③ 常见 Bug：Decode 位置编码从 0 重算!",
      len: 5,
      posUsed: "错用 pos = 0（RoPE 误当句首!）",
      qLen: "1（旋转角度与历史槽彻底错位）",
      comp: "输出立刻跑偏 / 复读乱码（off-by-one）",
      warn: true,
      descD: "变长批次或预分配缓存若让 kernel 靠 shape 猜位置，或 decode 忘了加 length 偏移，RoPE 会把新 token 当句首导致输出崩坏。",
      descM1: "Decode 忘了传绝对位置 length 会让 RoPE 错位，",
      descM2: "新 token 被当句首旋转，变长批次最易 off-by-one。"
    },
    {
      id: "paged",
      shortM: "分页+K8/V4量化",
      shortD: "④ 生产优化：PagedAttention 分块 + 优先保 K",
      len: 5,
      posUsed: "逻辑块表按需映射物理 Block",
      qLen: "同 System 前缀靠引用计数共享块",
      comp: "K 影响 logit 更敏感 → FP8 或 K8/V4",
      warn: false,
      descD: "PagedAttention 分块消碎片且结束必释放；量化时 K 进 attention logit 更敏感，常用 FP8 或 K8/V4。",
      descM1: "PagedAttention 按块分配消碎片，结束必释放；",
      descM2: "量化优先保 K 精度（K 进 logit 更敏感，常 K8/V4）。"
    }
  ];

  var SLOTS = ["t0", "t1", "t2", "t3", "t4(新)", "空", "空", "空"];

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)";

  var sel = 1; // start on Decode step
  var svg, btnEls = [];

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点击 4 个执行阶段（或 Tab + 方向键）：观察预分配 KV 槽位、显式 length 指针、RoPE 错位故障与分页量化。";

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

    svg = k.svgBox("KV Cache 预分配布局、显式 length 指针与分页量化");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label", "KV Cache 缓存槽位与 length 指针交互图");

    var cur = STATES[sel];
    var mainCol = cur.warn ? BROWN : BP;
    btnEls = [];

    T(16, 24, mob ? "KV Cache：槽位布局与位置指针" : "KV Cache 实现机制：预分配张量 [B, H_kv, L_max, dh] × length 指针", mob ? 14 : 15, {
      fill: INK, "font-weight": "700"
    });
    T(16, 42, mob ? "点 4 个阶段，看槽位写入、RoPE 偏移与分页" : "点下方 4 个阶段，看 Prefill/Decode 如何维护 length 指针并规避 RoPE 错位与显存碎片", 11.5, {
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
    T(slotX0, pY + 23, "预分配 K/V 缓存槽（L_max=8 示意，当前有效 length=" + cur.len + "）", 11.5, { fill: INK, "font-weight": "700" });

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
        { k: "位置编码 RoPE", v: cur.posUsed },
        { k: "本步 Q 长度 / 共享", v: cur.qLen },
        { k: "复杂度 / 量化特性", v: cur.comp }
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
      T(28, rY + 23, "显存公式：元素数 = 2 · L · H_kv · dh · B · 层数（长上下文时常超过模型权重本身）", 12, { fill: mainCol, "font-weight": "700" });
      T(28, rY + 47, cur.descD, 12, { fill: INK });
      T(28, rY + 70, "为什么不缓存 Q：Q 只用于当前 token 查询用完即弃；K/V 会被之后每个 token 反复读取，缓存才省重复算。", 11.5, { fill: MUTE });
    } else {
      T(26, rY + 22, "公式：2·L·H_kv·dh·B·层数（只存 K/V）", 11.5, { fill: mainCol, "font-weight": "700" });
      T(26, rY + 46, cur.descM1, 11.5, { fill: INK });
      T(26, rY + 67, cur.descM2, 11.5, { fill: INK });
      T(26, rY + 90, "切勿靠张量 shape 猜长度，易致 RoPE 错位。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();

    k.clearStats();
    k.addStat("显式 length 指针", "length = " + cur.len + " / L_max=8（示意）");
    k.addStat("位置编码 RoPE", cur.posUsed);
    k.addStat("显存与复杂度", cur.comp);

    if (typeof focusIdx === "number" && btnEls[focusIdx]) {
      btnEls[focusIdx].focus();
    }
  }

  k.note.textContent = "KV Cache 只缓存每层的 K 与 V 投影并用显式 length 指针驱动 RoPE 绝对位置，将单步 decode 从 O(T²) 降至 O(T)；生产配 PagedAttention 消碎片并优先保 K 量化精度。";
  draw();

  var rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { draw(); }, 120);
  });
};
