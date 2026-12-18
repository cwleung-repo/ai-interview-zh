/* Author: Gemini (second integrator)
 * Design reference for future models:
 * - Mechanism: Live stateful SSE/JSON streaming parser over 4 arbitrary TCP chunks
 *   grounded in knowledge/full/t9.json["t9q8"].
 * - Executes an actual mini SSE parser (normalize \r\n, append to buf, split on \n\n, ignore ':' heartbeat,
 *   join multi-line data:, handle [DONE] sentinel, JSON.parse complete events only).
 * - Dual viewBox (360 mobile / 720 desktop), inline !important font sizes (>=11.5px), no range sliders.
 */
window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q8"] = function (k) {
  "use strict";
  k.ctrls.innerHTML = "";
  k.host.setAttribute("data-author", "gemini");

  /* 4 realistic arbitrary TCP read chunks containing:
     1) half-packet split across Chunk 1 & 2,
     2) heartbeat comment ": ping\n\n",
     3) multi-line data JSON split across Chunk 2 & 3 with \r\n,
     4) [DONE] sentinel in Chunk 4. */
  var CHUNKS = [
    {
      raw: 'data: {"t":"你',
      show: 'data: {"t":"你',
      noteD: "Chunk 1 无 \\n\\n 分隔符：这是半包，绝不能直接 json.loads，全部留存 buf 等待下一块。",
      noteM: ["无 \\n\\n 分隔符，属半包：", "全部留在 buf，绝不直接解析。"]
    },
    {
      raw: '好"}\r\n\r\n: ping\n\ndata: {"a":\n',
      show: '好"}\\r\\n\\r\\n: ping\\n\\ndata: {"a":\\n',
      noteD: "Chunk 2 归一 \\r\\n 后切出完整事件 #1 并解析 JSON；忽略心跳注释 `: ping`；末尾半截多行 data 留 buf。",
      noteM: ["切出事件 #1 并解析；忽略 `: ping` 心跳；", "末尾半截多行 data 留在 buf。"]
    },
    {
      raw: 'data: 1}\n\ndata: [DO',
      show: 'data: 1}\\n\\ndata: [DO',
      noteD: "Chunk 3 补齐多行 data，按规范用 \\n 拼成 `{\"a\":\\n1}` 后 JSON.parse 得事件 #2；半截 `[DO` 留 buf。",
      noteM: ["多行 data 拼接解析得事件 #2；", "半截哨兵 `data: [DO` 留在 buf。"]
    },
    {
      raw: 'NE]\n\n',
      show: 'NE]\\n\\n',
      noteD: "Chunk 4 凑齐 `data: [DONE]` 哨兵：单独判定流结束，不喂给 json.loads；buf 清空为 0 字节。",
      noteM: ["凑齐 `[DONE]` 哨兵（非 JSON）：", "正常结束流，buf 清空为 0 字节。"]
    }
  ];

  /* Run the real streaming SSE state machine step-by-step */
  var TRACE = [];
  var buf = "";
  var totalBytes = 0;
  var emitted = [];
  var heartbeats = 0;
  var doneFlag = false;
  var naiveFails = 0;

  for (var i = 0; i < CHUNKS.length; i++) {
    var ch = CHUNKS[i];
    totalBytes += ch.raw.length;
    /* check if naive JSON.parse(chunk) would crash */
    try { JSON.parse(ch.raw); } catch (e) { naiveFails++; }

    buf += ch.raw.replace(/\r\n/g, "\n");
    var newEvents = [];
    var sepIdx;
    while ((sepIdx = buf.indexOf("\n\n")) !== -1) {
      var frame = buf.slice(0, sepIdx);
      buf = buf.slice(sepIdx + 2);
      var lines = frame.split("\n");
      var dataLines = [];
      var isCommentOnly = true;
      for (var li = 0; li < lines.length; li++) {
        var ln = lines[li];
        if (ln.indexOf(":") === 0) continue; // SSE heartbeat/comment
        isCommentOnly = false;
        if (ln.indexOf("data:") === 0) {
          var v = ln.slice(5);
          if (v.charAt(0) === " ") v = v.slice(1);
          dataLines.push(v);
        }
      }
      if (isCommentOnly) {
        heartbeats++;
        newEvents.push({ kind: "ping", text: ": ping（忽略心跳）" });
      } else if (dataLines.length > 0) {
        var payload = dataLines.join("\n");
        if (payload === "[DONE]") {
          doneFlag = true;
          newEvents.push({ kind: "done", text: "[DONE] 哨兵终止" });
        } else {
          var parsed = JSON.parse(payload);
          var compact = JSON.stringify(parsed);
          emitted.push(compact);
          newEvents.push({ kind: "json", text: "JSON: " + compact });
        }
      }
    }

    TRACE.push({
      step: i,
      chunkShow: ch.show,
      chunkLen: ch.raw.length,
      totalBytes: totalBytes,
      bufAfter: buf.replace(/\n/g, "\\n"),
      bufLen: buf.length,
      newEvents: newEvents,
      emittedCount: emitted.length,
      heartbeats: heartbeats,
      doneFlag: doneFlag,
      naiveFails: naiveFails
    });
  }

  var INK = "var(--ink)", MUTE = "var(--ink-mute)", RULE = "var(--rule-soft)",
      BP = "var(--blueprint)", BROWN = "var(--lab-brown-1, #8a5a2b)", RED = "var(--wrong, #b0344d)";

  var sel = 1; // default Chunk 2: shows split-event completion + heartbeat skip + trailing buf residue
  var mob = window.innerWidth <= 640;
  var svg, els;

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "点到达的 TCP 分块（或 Tab 后按方向键）：实时查看 buf 残留、\\n\\n 事件切分、心跳忽略与 [DONE] 哨兵。";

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
  function R(x, y, w, h, attrs) {
    var r = k.S("rect", Object.assign({ x: x, y: y, width: Math.max(1, w), height: Math.max(1, h) }, attrs || {}));
    svg.appendChild(r);
    return r;
  }
  function LN(x1, y1, x2, y2, attrs) {
    var l = k.S("line", Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, attrs || {}));
    svg.appendChild(l);
    return l;
  }

  function draw() {
    mob = window.innerWidth <= 640;
    var W = mob ? 360 : 720;
    var H = mob ? 504 : 444;

    svg = k.svgBox("流式 SSE/JSON 解析器：用 buf 吸收任意分块边界，只按 \\n\\n 切完整事件");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("role", "group");
    svg.setAttribute("data-author", "gemini");
    svg.setAttribute("aria-label",
      "SSE 流式解析状态图：4 个任意分块依次到达，演示 buf 残留字符数、按空行切分完整 JSON、忽略心跳与识别 [DONE] 哨兵。");

    if (mob) {
      T(12, 24, "SSE 解析不能假设 1 read = 1 事件", 16, { fill: INK, "font-weight": 700 });
      T(12, 46, "靠 buf 攒到 \\n\\n 再解析完整 JSON", 16, { fill: INK, "font-weight": 700 });
      T(12, 68, "点 4 个任意分块，单步执行真实状态机", 11.5, { fill: MUTE });
    } else {
      T(16, 28, "SSE 解析不能假设 1 次 read = 1 个事件：用 buf 攒到 \\n\\n 再解析", 17.5, { fill: INK, "font-weight": 700 });
      T(16, 50, "4 个含半包、\\r\\n、心跳与多行 data 的真实分块；点分块单步执行解析器（直接 json.loads 全崩）", 12.5, { fill: MUTE });
    }

    els = { chips: [], dynG: null, read: [] };

    /* 4 selectable chunk buttons */
    var chipY = mob ? 80 : 66;
    var chipH = 42;
    var chipGap = mob ? 5 : 12;
    var chipX0 = mob ? 10 : 16;
    var chipW = (W - chipX0 * 2 - chipGap * 3) / 4;

    for (var i = 0; i < TRACE.length; i++) {
      var tr = TRACE[i];
      var cx = chipX0 + i * (chipW + chipGap);
      var box = R(cx, chipY, chipW, chipH, {
        fill: "none", stroke: RULE, "stroke-width": 1.1, rx: 4, "pointer-events": "none"
      });
      var t1 = T(cx + chipW / 2, chipY + 17, "Chunk " + (i + 1), mob ? 12 : 13, {
        "text-anchor": "middle", fill: INK, "font-weight": 700
      });
      var t2 = T(cx + chipW / 2, chipY + 34, "buf " + tr.bufLen + " 字", 11.5, {
        "text-anchor": "middle", fill: MUTE
      });
      var ring = R(cx - 2, chipY - 2, chipW + 4, chipH + 4, {
        fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3",
        rx: 5, display: "none", "pointer-events": "none"
      });
      var hit = R(cx, chipY, chipW, chipH, {
        fill: "transparent", "pointer-events": "all", cursor: "pointer"
      });
      hit.setAttribute("tabindex", "0");
      hit.setAttribute("role", "button");
      hit.setAttribute("data-chunk", String(i));
      hit.setAttribute("aria-label",
        "Chunk " + (i + 1) + "：长度 " + tr.chunkLen + " 字符，处理后 buf 残留 " + tr.bufLen + " 字符，累计派发 " + tr.emittedCount + " 个 JSON 事件");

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
            e.preventDefault(); select(Math.min(TRACE.length - 1, idx + 1), true);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault(); select(Math.max(0, idx - 1), true);
          } else if (e.key === "Home") {
            e.preventDefault(); select(0, true);
          } else if (e.key === "End") {
            e.preventDefault(); select(TRACE.length - 1, true);
          }
        });
      })(i, ring);

      els.chips.push({ box: box, t1: t1, t2: t2, hit: hit });
    }

    /* Dynamic 3-stage state visualization: Chunk -> buf -> Output */
    els.dynG = k.S("g", {});
    svg.appendChild(els.dynG);

    /* Bottom readout */
    var rY = mob ? 416 : 360;
    els.read.push(T(mob ? 12 : 16, rY, "", mob ? 12.5 : 13.5, { fill: BP, "font-weight": 700 }));
    els.read.push(T(mob ? 12 : 16, rY + 21, "", mob ? 12 : 12.5, { fill: INK }));
    els.read.push(T(mob ? 12 : 16, rY + 41, "", mob ? 12 : 12.5, { fill: MUTE }));
    if (mob) {
      T(12, rY + 66, "须给 buf 设上限防 OOM；断线带 Last-Event-ID 续传。", 11.5, { fill: MUTE });
    } else {
      T(16, rY + 46, "健壮性要求：buf 必须设最大长度防无分隔符打满内存；区分正常 EOF 与半截断网，重连带 Last-Event-ID 续传。", 11.5, { fill: MUTE });
    }

    k.show(svg);
    addCredit();
    update();
  }

  function select(idx, moveFocus) {
    sel = Math.max(0, Math.min(TRACE.length - 1, idx));
    update();
    if (moveFocus && els.chips[sel] && els.chips[sel].hit) {
      els.chips[sel].hit.focus();
    }
  }

  function update() {
    var tr = TRACE[sel];
    var ch = CHUNKS[sel];

    for (var i = 0; i < TRACE.length; i++) {
      var c = els.chips[i];
      var on = i === sel;
      c.box.style.stroke = on ? BP : RULE;
      c.box.setAttribute("stroke-width", on ? "1.8" : "1.1");
      c.box.style.fill = on ? "rgba(53,83,255,.08)" : "none";
      c.t1.style.fill = on ? BP : INK;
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
    var wBox = mob ? 340 : 688;
    var rowYs = mob ? [138, 224, 310] : [126, 200, 274];
    var rowH = mob ? 68 : 58;

    /* Track 1: Incoming arbitrary chunk */
    dg.appendChild(k.S("rect", {
      x: xL, y: rowYs[0], width: wBox, height: rowH, rx: 4,
      fill: "var(--bg-surface)", stroke: RULE, "stroke-width": 1.2
    }));
    dt(xL + 10, rowYs[0] + 19, "① 到达分块 Chunk " + (sel + 1) + "（" + tr.chunkLen + " 字符）", 12, {
      fill: INK, "font-weight": 700
    });
    dt(xL + wBox - 10, rowYs[0] + 19, "直接 json.loads → 报错", 11.5, {
      "text-anchor": "end", fill: RED, "font-weight": 600
    });
    dt(xL + 10, rowYs[0] + (mob ? 44 : 42), tr.chunkShow, mob ? 11.5 : 12.5, { fill: INK });

    /* Down arrow 1 -> 2 */
    var midX = xL + wBox / 2;
    dg.appendChild(k.S("line", { x1: midX, y1: rowYs[0] + rowH, x2: midX, y2: rowYs[1] - 2, stroke: MUTE, "stroke-width": 1.3 }));

    /* Track 2: Live buffer buf after splitting on \n\n */
    var hasRes = tr.bufLen > 0;
    dg.appendChild(k.S("rect", {
      x: xL, y: rowYs[1], width: wBox, height: rowH, rx: 4,
      fill: hasRes ? "rgba(138,90,43,.09)" : "var(--bg-surface)",
      stroke: hasRes ? BROWN : RULE, "stroke-width": hasRes ? 1.5 : 1.1,
      "stroke-dasharray": hasRes ? "4 2" : "none"
    }));
    dt(xL + 10, rowYs[1] + 19, "② 缓冲区 buf（切完 \\n\\n 后留存未完半包）", 12, {
      fill: hasRes ? BROWN : MUTE, "font-weight": 700
    });
    dt(xL + wBox - 10, rowYs[1] + 19, "残留 " + tr.bufLen + " 字符", 11.5, {
      "text-anchor": "end", fill: hasRes ? BROWN : MUTE, "font-weight": 700
    });
    dt(xL + 10, rowYs[1] + (mob ? 44 : 42),
      hasRes ? ('"' + tr.bufAfter + '"') : "（空 — 所有完整帧已切出）",
      mob ? 11.5 : 12.5, { fill: hasRes ? INK : MUTE });

    /* Down arrow 2 -> 3 */
    dg.appendChild(k.S("line", { x1: midX, y1: rowYs[1] + rowH, x2: midX, y2: rowYs[2] - 2, stroke: BP, "stroke-width": 1.3 }));

    /* Track 3: Emitted complete events in this chunk */
    var hasEmit = tr.newEvents.length > 0;
    dg.appendChild(k.S("rect", {
      x: xL, y: rowYs[2], width: wBox, height: rowH, rx: 4,
      fill: hasEmit ? "rgba(53,83,255,.07)" : "var(--bg-surface)",
      stroke: hasEmit ? BP : RULE, "stroke-width": hasEmit ? 1.6 : 1.1
    }));
    dt(xL + 10, rowYs[2] + 19, "③ 本步派发结果（仅解析完整事件）", 12, {
      fill: hasEmit ? BP : MUTE, "font-weight": 700
    });
    dt(xL + wBox - 10, rowYs[2] + 19, "累计 JSON " + tr.emittedCount + " 条", 11.5, {
      "text-anchor": "end", fill: BP, "font-weight": 700
    });
    var outStr = hasEmit
      ? tr.newEvents.map(function (ev) { return ev.text; }).join("   |   ")
      : "（无完整 \\n\\n 帧，暂不派发）";
    dt(xL + 10, rowYs[2] + (mob ? 44 : 42), outStr, mob ? 11.5 : 12.5, {
      fill: hasEmit ? BP : MUTE, "font-weight": hasEmit ? 700 : 400
    });

    if (mob) {
      els.read[0].textContent = "Chunk " + (sel + 1) + "：已派发 " + tr.emittedCount + " 条 JSON · buf 剩 " + tr.bufLen + " 字";
      els.read[1].textContent = ch.noteM[0];
      els.read[2].textContent = ch.noteM[1];
    } else {
      els.read[0].textContent =
        "Chunk " + (sel + 1) + " 处理完毕：累计收到 " + tr.totalBytes + " 字符 · buf 残留 " +
        tr.bufLen + " 字符 · 已派发 " + tr.emittedCount + " 条 JSON";
      els.read[1].textContent = ch.noteD;
      els.read[2].textContent = "";
    }

    k.clearStats();
    k.addStat("当前分块", "Chunk " + (sel + 1) + " / 4（累计 " + tr.totalBytes + " 字）");
    k.addStat("buf 残留", tr.bufLen + " 字符");
    k.addStat("已派发 JSON / 心跳忽略", tr.emittedCount + " 条 · 忽略 " + tr.heartbeats + " 次");
    k.addStat("若直接 json.loads(chunk)", "失败 " + tr.naiveFails + " / " + (sel + 1) + " 次");
  }

  k.note.textContent = "图中 4 个分块由内置迷你 SSE 状态机实时执行：先将 \\r\\n 归一为 \\n，再循环按 \\n\\n 切帧，忽略冒号心跳行，多行 data 用 \\n 拼接，对 [DONE] 单独判停。";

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
