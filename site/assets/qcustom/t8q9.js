window.QCUSTOM = window.QCUSTOM || {};
window.QCUSTOM["t8q9"] = function (k) {
  k.ctrls.innerHTML = "";

  var mob = window.innerWidth <= 640;
  var W = mob ? 360 : 720;
  var H = mob ? 384 : 330;
  var sel = "gw";

  var sub = k.host.querySelector(".qviz-sub");
  if (sub) sub.textContent = "點節點或連線：看清請求方向，以及兩種回程連線各自的形狀。";

  var INFO = {
    cdn: {
      n: "CDN 邊緣快取", k1: "角色", v1: "靜態旁路", k2: "請求鏈", v2: "不在鏈上",
      note: "CDN 只送頁面、字型、圖片這類靜態資源；聊天請求不經過它，所以它不佔首 token 的時間。"
    },
    user: {
      n: "使用者", k1: "角色", v1: "起點＋終點", k2: "回程落點", v2: "SSE 與 WS 都回到這裡",
      note: "請求從使用者發出，串流也回到同一個使用者；回程是一條有終點的線，不是懸空的下行。"
    },
    gw: {
      n: "無狀態閘道", k1: "角色", v1: "鑑權・限流・路由", k2: "狀態", v2: "放外部儲存",
      note: "閘道本身不留會話狀態，狀態存在按 user_id 分片的儲存，所以實例能水平擴充、能滾動升級。"
    },
    pool: {
      n: "推理池", k1: "角色", v1: "按模型分池擴縮", k2: "輸出", v2: "邊生成邊推流",
      note: "推理池各模型獨立擴縮容；token 邊生成邊推，首 token 不必等整段回答生成完。"
    },
    sse: {
      n: "SSE 單向回程", k1: "方向", v1: "推理池 → 使用者", k2: "形狀", v2: "一條連線持續下行",
      note: "SSE 走普通 HTTP，單向下行、邊收邊推；箭頭直接落在使用者身上，回程不會中途斷掉。"
    },
    ws: {
      n: "WebSocket 全雙工", k1: "方向", v1: "使用者 ⇄ 閘道", k2: "何時用", v2: "上行・打斷・語音",
      note: "WebSocket 是另一條全雙工連線；只有需要上行、打斷或語音時才建立，不是預設路徑。"
    }
  };

  function T(x, y, s, size, extra) {
    var o = extra || {};
    var t = k.text(x, y, s, o);
    t.style.setProperty("font-size", size + "px", "important");
    return t;
  }

  function mk(id, color, rev) {
    var m = k.S("marker", {
      id: id, markerUnits: "userSpaceOnUse",
      markerWidth: 10, markerHeight: 7,
      refX: rev ? 0 : 10, refY: 3.5, orient: "auto"
    });
    m.appendChild(k.S("path", {
      d: rev ? "M10,0 L0,3.5 L10,7 Z" : "M0,0 L10,3.5 L0,7 Z",
      fill: color
    }));
    return m;
  }

  var defs = k.S("defs");
  defs.appendChild(mk("t8q9-blue", "var(--blueprint)"));
  defs.appendChild(mk("t8q9-brown", "var(--lab-brown-1)"));
  defs.appendChild(mk("t8q9-ink", "var(--ink)"));
  defs.appendChild(mk("t8q9-ink-rev", "var(--ink)", true));
  defs.appendChild(mk("t8q9-mute", "var(--ink-mute)"));

  var svg = k.svgBox("兩種回程連線：請求路徑、SSE 單向下行、WebSocket 全雙工旁路");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "聊天服務棧連線示意：請求由使用者經無狀態閘道到推理池；CDN 是靜態旁路；SSE 單向回程落到使用者；WebSocket 是另一條全雙工旁路。");
  svg.appendChild(defs);

  var items = [];

  function node(id, x, y, w, h, name, line, nameSize, lineSize, aria) {
    var g = k.S("g", {});
    var box = k.S("rect", {
      x: x, y: y, width: w, height: h,
      fill: "var(--bg)", stroke: "var(--rule-soft)", "stroke-width": 1.2
    });
    var cy = y + h / 2;
    var nm = T(x + w / 2, cy - 2, name, nameSize, {
      "text-anchor": "middle", fill: "var(--ink)", "font-weight": 700
    });
    var sb = T(x + w / 2, cy + 16, line, lineSize, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    });
    var ring = k.S("rect", {
      x: x - 3, y: y - 3, width: w + 6, height: h + 6, fill: "none",
      stroke: "var(--blueprint)", "stroke-width": 1.6, "stroke-dasharray": "4 3"
    });
    ring.style.opacity = "0";
    var hit = k.S("rect", {
      x: x, y: y, width: w, height: h, fill: "transparent", stroke: "transparent",
      tabindex: "0", role: "button", "aria-label": aria, "data-item": id
    });
    hit.style.cursor = "pointer";
    hit.style.outline = "none";

    g.appendChild(box);
    g.appendChild(ring);
    g.appendChild(nm);
    g.appendChild(sb);
    g.appendChild(hit);
    svg.appendChild(g);

    hit.addEventListener("focus", function () { ring.style.opacity = "1"; });
    hit.addEventListener("blur", function () { ring.style.opacity = "0"; });
    hit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.keyCode === 13 || e.keyCode === 32) {
        e.preventDefault();
        select(id);
      }
    });
    g.addEventListener("click", function () { select(id); });
    g.addEventListener("mouseenter", function () {
      if (sel !== id) box.style.stroke = "var(--blueprint)";
    });
    g.addEventListener("mouseleave", function () {
      if (sel !== id) box.style.stroke = "var(--rule-soft)";
    });

    items.push({
      id: id, hit: hit,
      apply: function (on) {
        box.style.fill = on ? "var(--blueprint)" : "var(--bg)";
        box.style.stroke = on ? "var(--blueprint)" : "var(--rule-soft)";
        nm.style.fill = on ? "var(--bg)" : "var(--ink)";
        sb.style.fill = on ? "var(--bg)" : "var(--ink-mute)";
        sb.style.opacity = on ? "0.85" : "1";
        hit.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
  }

  function lane(id, d, color, dash, mkStart, mkEnd, labs, aria) {
    var g = k.S("g", {});
    var vis = k.S("path", {
      d: d, fill: "none", stroke: color, "stroke-width": 1.7, "stroke-dasharray": dash || "none"
    });
    if (mkEnd) vis.setAttribute("marker-end", "url(#" + mkEnd + ")");
    if (mkStart) vis.setAttribute("marker-start", "url(#" + mkStart + ")");
    g.appendChild(vis);
    labs.forEach(function (L) {
      var t = T(L.x, L.y, L.s, L.size, {
        "text-anchor": L.anchor || "middle", fill: color, "font-weight": 700
      });
      L.el = t;
      g.appendChild(t);
    });
    var hit = k.S("path", {
      d: d, fill: "none", stroke: "transparent", "stroke-width": 14,
      "pointer-events": "stroke", tabindex: "0", role: "button",
      "aria-label": aria, "data-item": id
    });
    hit.style.cursor = "pointer";
    hit.style.outline = "none";
    g.appendChild(hit);
    svg.appendChild(g);

    hit.addEventListener("focus", function () {
      hit.style.stroke = "var(--blueprint)";
      hit.style.strokeOpacity = "0.20";
    });
    hit.addEventListener("blur", function () {
      hit.style.stroke = "transparent";
      hit.style.strokeOpacity = "1";
    });
    hit.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar" || e.keyCode === 13 || e.keyCode === 32) {
        e.preventDefault();
        select(id);
      }
    });
    g.addEventListener("click", function () { select(id); });
    g.addEventListener("mouseenter", function () {
      if (sel !== id) vis.style.opacity = "0.75";
    });
    g.addEventListener("mouseleave", function () {
      if (sel !== id) vis.style.opacity = "1";
    });

    items.push({
      id: id, hit: hit,
      apply: function (on) {
        vis.style.strokeWidth = on ? "3.2" : "1.7";
        vis.style.opacity = "1";
        labs.forEach(function (L) {
          if (!L.el) return;
          L.el.style.opacity = on ? "1" : "0.92";
        });
        hit.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
  }

  function select(id) {
    sel = id;
    items.forEach(function (it) { it.apply(it.id === id); });
    var d = INFO[id];
    k.clearStats();
    k.addStat("選中", d.n);
    k.addStat(d.k1, d.v1);
    k.addStat(d.k2, d.v2);
    k.addStat("可選", "4 節點 · 2 連線");
    k.note.textContent = d.note;
  }

  if (!mob) {
    /* ---------------------------- desktop 720 x 330 ---------------------------- */
    svg.appendChild(T(16, 30, "1 條請求路徑，2 種回程連線", 18, {
      fill: "var(--ink)", "font-weight": 700
    }));
    svg.appendChild(T(16, 52, "藍＝請求　棕＝SSE 單向回程　虛線＝WebSocket 全雙工", 11.5, {
      fill: "var(--ink-mute)"
    }));

    node("cdn", 16, 104, 130, 64, "CDN · 邊緣快取", "靜態資源，不進請求鏈", 12.5, 10,
      "CDN 邊緣快取：靜態資源旁路，不在聊天請求鏈上");
    node("user", 172, 104, 120, 64, "使用者", "瀏覽器 / App", 15, 10,
      "使用者：請求起點，也是 SSE 與 WebSocket 回程的終點");
    node("gw", 368, 104, 148, 64, "無狀態閘道", "鑑權 · 限流 · 路由", 15, 10,
      "無狀態閘道：鑑權、限流、路由；會話狀態放外部儲存");
    node("pool", 588, 104, 116, 64, "推理池", "按模型分池", 15, 10,
      "推理池：按模型分池擴縮，邊生成邊推流");

    /* CDN static side branch into the user (not part of the request lane) */
    svg.appendChild(k.S("line", {
      x1: 146, y1: 136, x2: 172, y2: 136,
      stroke: "var(--ink-mute)", "stroke-width": 1.3, "stroke-dasharray": "2 3",
      "marker-end": "url(#t8q9-mute)"
    }));

    /* request lane: user -> stateless gateway -> inference pool */
    svg.appendChild(k.S("line", {
      x1: 292, y1: 136, x2: 368, y2: 136,
      stroke: "var(--blueprint)", "stroke-width": 1.8, "marker-end": "url(#t8q9-blue)"
    }));
    svg.appendChild(T(330, 123, "HTTP 請求", 10.5, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    }));
    svg.appendChild(k.S("line", {
      x1: 516, y1: 136, x2: 588, y2: 136,
      stroke: "var(--blueprint)", "stroke-width": 1.8, "marker-end": "url(#t8q9-blue)"
    }));
    svg.appendChild(T(552, 123, "HTTP", 10.5, {
      "text-anchor": "middle", fill: "var(--ink-mute)"
    }));

    /* SSE: one-way return, pool -> user, arrow ends on the user */
    lane("sse", "M646,168 L646,244 L232,244 L232,168", "var(--lab-brown-1)", "", null, "t8q9-brown", [
      { x: 372, y: 236, s: "SSE 單向回程：邊收邊推，終點是使用者", size: 11 }
    ], "SSE 單向回程：從推理池持續下行，終點是使用者，不是懸空的下行");

    /* WebSocket: separate full-duplex lane user <-> gateway */
    lane("ws", "M276,168 L276,214 L442,214 L442,168", "var(--ink)", "5 4", "t8q9-ink-rev", "t8q9-ink", [
      { x: 359, y: 204, s: "WebSocket 全雙工", size: 11 }
    ], "WebSocket 全雙工旁路：使用者和閘道之間雙向，非預設路徑");

    svg.appendChild(T(16, 286, "CDN 只走靜態旁路，不在請求鏈上；請求是使用者 → 閘道 → 推理池。", 10.5, {
      fill: "var(--ink-mute)"
    }));
    svg.appendChild(T(16, 310, "SSE 一條連線持續下行；要上行、打斷或語音，才另開 WebSocket。", 10.5, {
      fill: "var(--ink-mute)"
    }));
  } else {
    /* ----------------------------- mobile 360 x 384 ----------------------------- */
    svg.appendChild(T(10, 26, "1 條請求路徑，2 種回程連線", 17, {
      fill: "var(--ink)", "font-weight": 700
    }));
    svg.appendChild(T(10, 46, "藍＝請求　棕＝SSE　虛線＝WebSocket", 11, {
      fill: "var(--ink-mute)"
    }));

    node("cdn", 104, 58, 152, 44, "CDN · 邊緣快取", "靜態資源，不進請求鏈", 12, 11,
      "CDN 邊緣快取：靜態資源旁路，不在聊天請求鏈上");
    svg.appendChild(k.S("line", {
      x1: 180, y1: 102, x2: 180, y2: 116,
      stroke: "var(--ink-mute)", "stroke-width": 1.3, "stroke-dasharray": "2 3",
      "marker-end": "url(#t8q9-mute)"
    }));

    node("user", 80, 116, 200, 48, "使用者", "瀏覽器 / App", 15, 11,
      "使用者：請求起點，也是 SSE 與 WebSocket 回程的終點");
    svg.appendChild(k.S("line", {
      x1: 180, y1: 164, x2: 180, y2: 196,
      stroke: "var(--blueprint)", "stroke-width": 1.8, "marker-end": "url(#t8q9-blue)"
    }));
    svg.appendChild(T(188, 184, "HTTP 請求", 11, {
      "text-anchor": "start", fill: "var(--ink-mute)"
    }));

    node("gw", 80, 196, 200, 48, "無狀態閘道", "鑑權 · 限流 · 路由", 15, 11,
      "無狀態閘道：鑑權、限流、路由；會話狀態放外部儲存");
    svg.appendChild(k.S("line", {
      x1: 180, y1: 244, x2: 180, y2: 276,
      stroke: "var(--blueprint)", "stroke-width": 1.8, "marker-end": "url(#t8q9-blue)"
    }));
    svg.appendChild(T(188, 264, "HTTP 請求", 11, {
      "text-anchor": "start", fill: "var(--ink-mute)"
    }));

    node("pool", 80, 276, 200, 48, "推理池", "按模型分池", 15, 11,
      "推理池：按模型分池擴縮，邊生成邊推流");

    lane("sse", "M80,300 L36,300 L36,140 L80,140", "var(--lab-brown-1)", "", null, "t8q9-brown", [
      { x: 6, y: 128, s: "SSE 回程", size: 11, anchor: "start" },
      { x: 6, y: 318, s: "邊收邊推", size: 10.5, anchor: "start" }
    ], "SSE 單向回程：從推理池沿左側上行，終點是使用者");

    lane("ws", "M280,130 L324,130 L324,213 L280,213", "var(--ink)", "5 4", "t8q9-ink-rev", "t8q9-ink", [
      { x: 288, y: 236, s: "WS 全雙工", size: 11, anchor: "start" }
    ], "WebSocket 全雙工旁路：使用者和閘道之間雙向，非預設路徑");

    svg.appendChild(T(10, 348, "SSE 只下行；上行、打斷或語音才換 WebSocket。", 11, {
      fill: "var(--ink-mute)"
    }));
    svg.appendChild(T(10, 370, "CDN 只快取靜態，不在請求鏈上。", 11, {
      fill: "var(--ink-mute)"
    }));
  }

  k.show(svg);
  select(sel);
};
