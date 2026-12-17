window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t2q11"] = function (k) {
  k.ctrls.innerHTML = "";
  var n = k.slider("主張數", 6, 24, 12, 1, function (v) { return v + " 句"; });
  var sup = k.slider("平均支援度", 0.2, 0.9, 0.6, 0.05, function (v) { return v.toFixed(2); });
  var tau = k.slider("校驗閾值", 0.3, 0.9, 0.55, 0.05, function (v) { return v.toFixed(2); });
  n.on(draw); sup.on(draw); tau.on(draw);

  function draw() {
    var count = n.value, p = sup.value, th = tau.value;
    var kept = 0, strong = 0, weakKept = 0, chips = "", removed = 0;
    for (var i = 0; i < count; i++) {
      var base = 0.2 + 0.7 * ((i * 0.6180339887) % 1);
      var s = Math.max(0.02, Math.min(0.99, base + (p - 0.6)));
      var ok = s >= th, isStrong = s >= 0.7;
      if (ok) { kept++; if (isStrong) strong++; else weakKept++; } else removed++;
      var bg, bd, col;
      if (ok && isStrong) { bg = "rgba(53,83,255,.14)"; bd = "var(--blueprint)"; col = "var(--ink)"; }
      else if (ok && !isStrong) { bg = "rgba(138,90,43,.14)"; bd = "var(--lab-brown-1)"; col = "var(--ink)"; }
      else { bg = "transparent"; bd = "var(--rule-soft)"; col = "var(--ink-mute)"; }
      chips += '<div title="支援度 ' + s.toFixed(2) + '" style="min-width:0;padding:5px 4px;border:1px dashed ' + bd +
        ';background:' + bg + ';color:' + col + ';font:11px var(--font-mono);text-align:center">[' + (i + 1) + ']</div>';
    }
    var acc = kept ? strong / kept * 100 : 0;
    var cov = count ? kept / count * 100 : 0;
    k.stage.innerHTML = '<div style="padding:4px 0">' +
      '<div style="font:11px var(--font-mono);color:var(--ink-mute);margin-bottom:6px">逐句蘊含校驗：藍 = 強支援，棕 = 弱支援保留，灰 = 刪除</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:4px">' + chips + '</div>' +
      '<div style="display:flex;gap:10px;margin-top:12px;font:11px var(--font-mono);color:var(--ink-mute)">' +
      '<span>引用準確率 ' + acc.toFixed(0) + '%</span><span>覆蓋率 ' + cov.toFixed(0) + '%</span>' +
      '<span>刪弱支援 ' + removed + ' 句</span></div></div>';
    k.clearStats();
    k.addStat("保留主張", kept + " / " + count);
    k.addStat("引用準確率", kept ? acc.toFixed(0) + "%" : "—");
    k.addStat("覆蓋率", cov.toFixed(0) + "%");
    k.addStat("弱支援被刪", removed + " 句");
    k.note.textContent = "強校驗會刪掉弱支援的句子，覆蓋率下降；寧可少說也不要錯引，缺口用追問或補充檢索解決，而不是放寬校驗換好看的覆蓋率。";
  }
  draw();
};
