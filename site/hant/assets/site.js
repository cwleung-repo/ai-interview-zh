/* 互動：主題切換 / 搜尋過濾 / 分類篩選 / 全部展開 */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---- theme ---- */
  function paintThemeIcon() {
    var icon = document.getElementById("themeIcon");
    if (!icon) return;
    var light = root.getAttribute("data-theme") === "light";
    icon.textContent = light ? "☾" : "☀";
    var btn = document.getElementById("themeToggle");
    if (btn) btn.setAttribute("aria-label", light ? "切換到暗色主題" : "切換到亮色主題");
  }
  function setTheme(mode) {
    root.setAttribute("data-theme", mode);
    try { localStorage.setItem("theme", mode); } catch (e) {}
    paintThemeIcon();
  window.dispatchEvent(new Event("themechange"));
  }
  var toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.onclick = function () {
      setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
    };
  }
  paintThemeIcon();

  /* ---- filtering ---- */
  var input = document.getElementById("filterInput");
  var items = Array.prototype.slice.call(document.querySelectorAll("[data-filter-item]"));
  var totalRows = items.filter(function (el) { return !el.hasAttribute("data-filter-card"); }).length;
  var countEl = document.getElementById("filterCount");
  var chips = Array.prototype.slice.call(document.querySelectorAll("input[name='cat']"));
  var groups = Array.prototype.slice.call(document.querySelectorAll("[data-group-block]"));
  var allDetails = document.querySelector(".iv-all");

  function activeCat() {
    for (var i = 0; i < chips.length; i++) if (chips[i].checked) return chips[i].value;
    return "all";
  }

  function apply() {
    var q = (input && input.value ? input.value : "").trim().toLowerCase();
    var cat = activeCat();
    var shown = 0;
    if (allDetails && q) allDetails.open = true;
    items.forEach(function (el) {
      var hay = (el.getAttribute("data-search") || "").toLowerCase();
      var okText = !q || hay.indexOf(q) !== -1;
      var okCat = cat === "all" || el.getAttribute("data-cat") === cat;
      var ok = okText && okCat;
      el.hidden = !ok;
      if (ok && !el.hasAttribute("data-filter-card")) shown++;
    });
    groups.forEach(function (g) {
      var any = g.querySelector("[data-filter-item]:not([hidden])");
      g.hidden = !any;
    });
    if (countEl) countEl.textContent = shown + " / " + totalRows + " 題";
    var empty = document.getElementById("filterEmpty");
    if (empty) empty.hidden = shown !== 0;
  }

  if (input) {
    input.oninput = apply;
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== input) {
        e.preventDefault();
        input.focus();
        input.select();
      }
      if (e.key === "Escape" && document.activeElement === input) {
        input.value = "";
        apply();
        input.blur();
      }
    });
  }
  chips.forEach(function (c) { c.onchange = apply; });
  apply();

  /* ---- expand / collapse all answers ---- */
  var answers = function () {
    return Array.prototype.slice.call(document.querySelectorAll("details.iv-answer, details.q-answer"));
  };
  function bindAll(sel, fn) {
    Array.prototype.slice.call(document.querySelectorAll(sel)).forEach(function (el) {
      el.addEventListener("click", function () { fn(el); });
    });
  }
  bindAll('#expandAll, [data-action="expand-all"]', function () {
    answers().forEach(function (d) { d.open = true; });
  });
  bindAll('#collapseAll, [data-action="collapse-all"]', function () {
    answers().forEach(function (d) {
      if (!d.classList.contains("iv-answer-lead")) d.open = false;
    });
  });

  /* ---- print: 展開所有答案，列印後恢復 ---- */
  var openedForPrint = [];
  window.addEventListener("beforeprint", function () {
    openedForPrint = answers().filter(function (d) { return !d.open; });
    openedForPrint.forEach(function (d) { d.open = true; });
  });
  window.addEventListener("afterprint", function () {
    openedForPrint.forEach(function (d) { d.open = false; });
    openedForPrint = [];
  });

  /* ---- copy page link ---- */
  bindAll('#copyLink, [data-action="copy-link"]', function (btn) {
    var url = window.location.href;
    var orig = btn.textContent;
    function done() {
      btn.textContent = "已複製連結";
      setTimeout(function () { btn.textContent = orig; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt("複製連結", url); });
    } else {
      window.prompt("複製連結", url);
    }
  });

  /* ---- question page TOC: auto-expand target details & scroll-spy ---- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".iv-rail-toc a[href^='#']"));
  if (tocLinks.length) {
    var tocPairs = tocLinks.map(function (a) {
      var id = a.getAttribute("href").slice(1);
      var target = document.getElementById(id);
      a.addEventListener("click", function () {
        if (!target) return;
        if (target.tagName === "DETAILS") {
          target.open = true;
        } else {
          var inner = target.querySelector("details[data-toc-target]");
          if (inner) inner.open = true;
        }
      });
      return { link: a, target: target };
    }).filter(function (p) { return p.target; });

    function setActive(id) {
      tocPairs.forEach(function (p) {
        p.link.classList.toggle("is-active", p.target.id === id);
      });
    }
    if (tocPairs.length) setActive(tocPairs[0].target.id);

    if ("IntersectionObserver" in window && tocPairs.length) {
      var visible = {};
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
        for (var i = 0; i < tocPairs.length; i++) {
          if (visible[tocPairs[i].target.id]) {
            setActive(tocPairs[i].target.id);
            return;
          }
        }
      }, { rootMargin: "-18% 0px -65% 0px", threshold: 0 });
      tocPairs.forEach(function (p) { obs.observe(p.target); });
    }
  }
})();
