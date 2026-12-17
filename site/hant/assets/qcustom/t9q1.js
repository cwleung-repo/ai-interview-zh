window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t9q1"] = function (k) {
  k.ctrls.innerHTML = "";
  var d = 4096, H = 32, G = 4, fp8 = false;

  var dm = k.slider("d_model", 512, 4096, 4096, 512, function (v) { return v + ""; });
  var hm = k.slider("頭數 H", 8, 64, 32, 8, function (v) { return v + ""; });
  var gm = k.slider("每 KV 頭服務 G 個 Q 頭", 1, 8, 4, 1, function (v) { return v + ""; });
  var f8 = k.check("fp8 KV 快取", false);

  function divisors(n) {
    var out = [];
    for (var i = 1; i <= n; i++) if (n % i === 0) out.push(i);
    return out;
  }
  function pickDivisor(n, g) {
    // 取不超過 g 的最大整除因子，保證 GQA 分組合法
    var best = 1;
    divisors(n).forEach(function (q) { if (q <= g) best = q; });
    return best;
  }

  function draw() {
    d = dm.value; H = hm.value; G = pickDivisor(H, gm.value); fp8 = f8.value;

    var dh = d / H, Hkv = H / G, bytes = fp8 ? 1 : 2;
    var kvToken = 2 * Hkv * dh * bytes;          // K + V
    var kvMHA = 2 * H * dh * bytes;
    var params = 2 * d * d + 2 * d * Hkv * dh;   // Q/O 全量 + K/V 分組
    var paramsMHA = 4 * d * d;
    var perStep = kvToken * 32 * 2;               // batch 32、CTX 2k 的示意：僅按 32×2k 的倍數
    var layerBytes = kvToken * 2048 * 32;         // batch 32 × 2k ctx（示意）

    var heads = "";
    for (var g = 0; g < Hkv; g++) {
      heads += '<div style="display:flex;gap:2px;padding-right:6px;border-right:1px solid var(--rule-soft);margin-right:2px">';
      for (var q = 0; q < G; q++) {
        heads += '<i title="Q 頭 ' + (g * G + q + 1) + ' → KV 頭 ' + (g + 1) + '" style="display:block;width:14px;height:16px;background:rgba(53,83,255,' +
          (0.35 + (g % 4) * 0.16).toFixed(2) + ')"></i>';
      }
      heads += '</div>';
    }

    var kvBar = '<div style="display:grid;grid-template-columns:64px minmax(0,1fr) 84px;gap:8px;align-items:center;height:24px">' +
      '<span style="font:10px var(--mono);color:var(--ink-mute)">KV/MHA</span>' +
      '<div style="height:12px;background:var(--bg-surface);border:1px solid var(--rule-soft);overflow:hidden"><i style="display:block;height:100%;width:' + (Hkv / H * 100).toFixed(1) + '%;background:var(--blueprint)"></i></div>' +
      '<span style="font:10px var(--mono);text-align:right">' + (Hkv / H * 100).toFixed(0) + '%</span></div>';

    var html = '<div style="padding:2px 0 0">' +
      '<div style="font:11px var(--mono);color:var(--ink-mute);margin-bottom:6px">Q 頭 ' + H + ' 個，按 KV 頭分組（每組 ' + G + ' 個 Q 頭共享 1 份 K/V）</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:2px;justify-content:flex-start">' + heads + '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:6px">KV 頭 ' + Hkv + ' 份 · dh=' + dh + ' · ' + (fp8 ? "fp8" : "fp16") + ' 快取</div>' +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--rule-soft)">' + kvBar + '</div>' +
      '<div style="font:10px var(--mono);color:var(--ink-mute);margin-top:6px">每 token K+V = ' + (kvToken / 1024).toFixed(1) + ' KB（MHA 為 ' + (kvMHA / 1024).toFixed(1) + ' KB）</div>' +
      '</div>';

    k.stage.innerHTML = html;
    k.clearStats();
    k.addStat("KV 頭", Hkv + " / " + H);
    k.addStat("每 token KV", (kvToken / 1024).toFixed(1) + " KB");
    k.addStat("投影引數", (params / 1e6).toFixed(1) + "M");
    k.addStat("佔 MHA", (params / paramsMHA * 100).toFixed(0) + "%");
    k.addStat("decode 讀 KV", (layerBytes / 1e6).toFixed(1) + " MB/層");
    k.note.textContent = "引數 = 2d²（Q/O）+ 2d·H_kv·dh（K/V），MHA 為 4d²；KV 快取從 H 份降到 H_kv 份。" +
      (G !== gm.value ? " H=" + H + " 不能按 " + gm.value + " 整除，已取合法分組 G=" + G + "。" : "") +
      " decode 是頻寬瓶頸，GQA 省的是每步要讀的 KV 位元組，不是 FLOPs；repeat 會複製視訊記憶體，推理時用 expand/stride 檢視。";
  }
  dm.on(draw); hm.on(draw); gm.on(draw); f8.on(draw); draw();
};
