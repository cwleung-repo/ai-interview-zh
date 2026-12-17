window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t3q6"] = function (k) {
  k.ctrls.innerHTML = "";
  var depth = 2;
  var s = k.slider("记忆层级", 1, 3, 2, 1, function (v) { return ["工作记忆", "情节记忆", "语义记忆"][v - 1]; });
  function draw() {
    depth = s.value;
    k.stage.innerHTML = '<div style="display:grid;gap:10px;padding:8px 0">' +
      '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.06);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>工作记忆</b><span style="font:12px var(--mono);color:var(--muted)">当前任务</span></div>' +
      (depth >= 2 ? '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.09);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>情节记忆</b><span style="font:12px var(--mono);color:var(--muted)">过去事件</span></div>' : '') +
      (depth >= 3 ? '<div style="height:38px;border:1px solid var(--rule);background:rgba(53,83,255,.12);display:flex;align-items:center;justify-content:space-between;padding:0 12px"><b>语义记忆</b><span style="font:12px var(--mono);color:var(--muted)">稳定知识</span></div>' : '') +
      '</div>';
    k.clearStats();
    k.addStat("层级", depth);
    k.addStat("检索范围", depth === 1 ? "当前上下文" : depth === 2 ? "当前 + 近期事件" : "当前 + 事件 + 知识库");
    k.note.textContent = "层级越高，覆盖越广，检索和一致性成本也越高。";
  }
  s.on(draw); draw();
};
