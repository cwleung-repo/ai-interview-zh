window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q2"] = function (k) {
  k.ctrls.innerHTML = "";
  var st = k.check("結構化輸出 json_schema", true);
  var fc = k.check("函式呼叫 tool_calls", true);
  var n = k.slider("並行工具呼叫", 1, 4, 2, 1, function (v) { return v + " 個"; });
  var val = k.check("宿主做引數語義校驗", true);
  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "切換結構化輸出或函式呼叫，看時間線上多出哪些訊息與 tool_call_id 配對；開啟語義校驗，看宿主多出的檢查節點。";
  function draw() {
    var S = st.value, F = fc.value, N = n.value, V = val.value;
    var msgs = S && F ? 3 + N : F ? 2 + N : S ? 1 : 0;
    var checks = F && V ? 3 * N : 0;
    var seq = [];
    if (S) seq.push({ lane: 0, label: "json_schema", kind: "schema" });
    if (F) {
      seq.push({ lane: 0, label: "tool_calls ×" + N, kind: "call" });
      seq.push({ lane: 1, label: "執行 ×" + N, kind: "host" });
      seq.push({ lane: 2, label: "tool ×" + N, kind: "tool" });
      seq.push({ lane: 0, label: "繼續 + 定稿", kind: "final" });
    }
    if (!S && !F) seq.push({ lane: 0, label: "無輸出模式", kind: "none" });
    var W = 600, H = 300, x0 = 72, x1 = 540, yL = [88, 146, 204], bw = Math.min(92, (x1 - x0) / Math.max(1, seq.length) - 10);
    var title = (S ? "結構化輸出" : "") + (S && F ? " + " : "") + (F ? "函式呼叫" : "") + "：" + seq.length + " 條訊息" + (F ? "，tool_call_id ×" + N : "");
    var svg = k.svgBox(title);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.appendChild(k.text(8, 24, title, { "font-size": 14, "font-weight": 700, fill: "var(--ink)" }));
    svg.appendChild(k.text(8, 42, "訊息時間線：模型 → 宿主 → 工具 → 回傳；每格是一條訊息", { "font-size": 11, fill: "var(--ink-mute)" }));

    ["模型", "宿主", "工具"].forEach(function (lab, i) {
      svg.appendChild(k.text(8, yL[i] + 16, lab, { "font-size": 11, fill: "var(--ink)" }));
      svg.appendChild(k.S("line", { x1: x0, y1: yL[i] + 20, x2: x1, y2: yL[i] + 20, stroke: "var(--rule-soft)", "stroke-width": 1 }));
    });
    var step = (x1 - x0 - bw) / Math.max(1, seq.length - 1);
    seq.forEach(function (m, i) {
      var x = x0 + i * step;
      var y = yL[m.lane];
      var fill = m.kind === "call" ? "var(--blueprint)" : m.kind === "tool" ? "var(--lab-brown-1)" : "var(--ink)";
      var box = k.S("rect", { x: x, y: y, width: bw, height: 32, fill: fill, opacity: 0.88 });
      svg.appendChild(box);
      svg.appendChild(k.text(x + bw / 2, y + 20, m.label, { "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "#fff" }));
      if (i) {
        var px = x0 + (i - 1) * step + bw, py = yL[seq[i - 1].lane] + 16;
        svg.appendChild(k.S("line", { x1: px, y1: py, x2: x, y2: y + 16, stroke: "var(--ink-mute)", "stroke-width": 1, "marker-end": "url(#arrow)" }));
      }
      svg.appendChild(k.text(x + bw / 2, 270, String(i + 1), { "text-anchor": "middle", "font-size": 9, fill: "var(--ink-mute)" }));
    });
    svg.appendChild(k.S("line", { x1: x0, y1: 280, x2: x1, y2: 280, stroke: "var(--ink)", "stroke-width": 1.2 }));
    svg.appendChild(k.text(x1, 292, "訊息序號", { "text-anchor": "end", "font-size": 9, fill: "var(--ink-mute)" }));
    if (F && V) svg.appendChild(k.text(8, 292, "宿主校驗：範圍 / 列舉 / 權限（×3N）", { "font-size": 10, fill: "var(--lab-brown-1)" }));

    k.show(svg);

    k.clearStats();
    k.addStat("訊息往返", msgs + " 條");
    k.addStat("tool_call_id 配對", F ? N + " 組" : "0 組");
    k.addStat("宿主校驗項", checks);
    k.addStat("副作用", F ? "可能有（工具執行）" : "無");
    k.note.textContent = "結構化輸出是格式問題（可解析、無副作用）；函式呼叫是控制流問題（有 id 配對、宿主執行、引數必須做語義與權限校驗）。";
  }
  st.on(draw); fc.on(draw); n.on(draw); val.on(draw); draw();
};
