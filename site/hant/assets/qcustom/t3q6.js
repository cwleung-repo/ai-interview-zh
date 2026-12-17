window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var depth = 2;
  var s = k.slider("記憶層級", 1, 3, 2, 1, function (v) { return ["工作記憶", "情節記憶", "語義記憶"][v - 1]; });
  function draw() {
    depth = s.value;
    k.stage.innerHTML = '<div style="display:grid;gap:10px;padding:8px 0">' +
      '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.06);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>工作記憶</b><span style="font:12px var(--mono);color:var(--muted)">當前任務</span></div>' +
      (depth >= 2 ? '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.09);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>情節記憶</b><span style="font:12px var(--mono);color:var(--muted)">過去事件</span></div>' : '') +
      (depth >= 3 ? '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.12);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>語義記憶</b><span style="font:12px var(--mono);color:var(--muted)">穩定知識</span></div>' : '') +
      '</div>';
    k.clearStats();
    k.addStat("層級", depth);
    k.addStat("檢索範圍", depth === 1 ? "當前上下文" : depth === 2 ? "當前 + 近期事件" : "當前 + 事件 + 知識庫");
    k.note.textContent = "層級越高，覆蓋越廣，檢索和一致性成本也越高。";
  }
  s.on(draw); draw();
};
