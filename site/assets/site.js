/* 交互：主题切换 / 搜索过滤 / 分类筛选 / 全部展开 */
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
    if (btn) btn.setAttribute("aria-label", light ? "切换到暗色主题" : "切换到亮色主题");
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
    if (countEl) countEl.textContent = shown + " / " + totalRows + " 题";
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
  function syncActionButtons() {
    var list = answers();
    if (!list.length) return;
    var allOpen = list.every(function (d) { return d.open; });
    var allClosed = list.every(function (d) { return !d.open; });
    Array.prototype.slice.call(document.querySelectorAll('#expandAll, [data-action="expand-all"]')).forEach(function (b) {
      b.setAttribute("aria-pressed", allOpen ? "true" : "false");
    });
    Array.prototype.slice.call(document.querySelectorAll('#collapseAll, [data-action="collapse-all"]')).forEach(function (b) {
      b.setAttribute("aria-pressed", allClosed ? "true" : "false");
    });
    Array.prototype.slice.call(document.querySelectorAll('[data-action="toggle-all"]')).forEach(function (b) {
      b.textContent = allOpen ? "收起全部" : "展开全部";
      b.setAttribute("aria-pressed", allOpen ? "true" : "false");
    });
    var fList = Array.prototype.slice.call(document.querySelectorAll("#followups details.iv-answer-small"));
    if (fList.length) {
      var fAllOpen = fList.every(function (d) { return d.open; });
      Array.prototype.slice.call(document.querySelectorAll('[data-action="toggle-followups"]')).forEach(function (b) {
        b.textContent = fAllOpen ? "收起全部追问" : "展开全部追问";
        b.setAttribute("aria-pressed", fAllOpen ? "true" : "false");
      });
    }
    var lead = document.querySelector(".iv-answer-lead");
    if (lead) {
      var hint = lead.querySelector(".iv-sum-hint");
      if (hint) hint.textContent = lead.open ? "点此收起可自测口述" : "先口述一遍，再点此核对";
    }
  }
  bindAll('#expandAll, [data-action="expand-all"]', function () {
    answers().forEach(function (d) { d.open = true; });
    syncActionButtons();
  });
  bindAll('#collapseAll, [data-action="collapse-all"]', function () {
    answers().forEach(function (d) { d.open = false; });
    syncActionButtons();
  });
  bindAll('[data-action="toggle-all"]', function () {
    var list = answers();
    var allOpen = list.length && list.every(function (d) { return d.open; });
    list.forEach(function (d) { d.open = !allOpen; });
    syncActionButtons();
  });
  bindAll('[data-action="toggle-followups"]', function () {
    var fList = Array.prototype.slice.call(document.querySelectorAll("#followups details.iv-answer-small"));
    var fAllOpen = fList.every(function (d) { return d.open; });
    fList.forEach(function (d) { d.open = !fAllOpen; });
    syncActionButtons();
  });
  answers().forEach(function (d) { d.addEventListener("toggle", syncActionButtons); });
  syncActionButtons();

  /* ---- print: 展开所有答案，打印后恢复 ---- */
  var openedForPrint = [];
  window.addEventListener("beforeprint", function () {
    openedForPrint = answers().filter(function (d) { return !d.open; });
    openedForPrint.forEach(function (d) { d.open = true; });
  });
  window.addEventListener("afterprint", function () {
    openedForPrint.forEach(function (d) { d.open = false; });
    openedForPrint = [];
  });

  /* ---- copy page link (double-click safe + screen-reader status) ---- */
  bindAll('#copyLink, [data-action="copy-link"]', function (btn) {
    var url = window.location.href;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
    function done() {
      if (btn._copyTimer) clearTimeout(btn._copyTimer);
      btn.textContent = btn.dataset.copiedLabel || "已复制链接";
      btn.classList.add("is-copied");
      var live = document.getElementById("copyStatus");
      if (live) {
        live.textContent = "";
        setTimeout(function () { live.textContent = "已复制本页链接"; }, 30);
      }
      btn._copyTimer = setTimeout(function () {
        btn.textContent = btn.dataset.origLabel;
        btn.classList.remove("is-copied");
      }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt("复制链接", url); });
    } else {
      window.prompt("复制链接", url);
    }
  });

  /* ---- question page TOC: deterministic scroll-spy + auto-expand + hash load ---- */
  var railLinks = Array.prototype.slice.call(document.querySelectorAll(".iv-rail-toc a[href^='#']"));
  var mobLinks = Array.prototype.slice.call(document.querySelectorAll(".iv-mobile-toc a[href^='#']"));
  var allTocLinks = railLinks.concat(mobLinks);

  function expandTargetById(id) {
    var target = document.getElementById(id);
    if (!target) return null;
    if (target.tagName === "DETAILS") {
      target.open = true;
    } else {
      Array.prototype.slice.call(target.querySelectorAll("details[data-toc-target]")).forEach(function (d) {
        d.open = true;
      });
    }
    syncActionButtons();
    return target;
  }

  if (allTocLinks.length) {
    var tocTargets = [];
    var seen = {};
    railLinks.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      if (el && !seen[id]) { seen[id] = true; tocTargets.push({ id: id, el: el }); }
    });

    function setActive(id) {
      allTocLinks.forEach(function (a) {
        var on = a.getAttribute("href") === "#" + id;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    }

    var spyLockUntil = 0;
    allTocLinks.forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href").slice(1);
        var target = expandTargetById(id);
        if (!target) return;
        e.preventDefault();
        var mobDet = a.closest(".iv-mobile-toc");
        if (mobDet) mobDet.open = false;
        setActive(id);
        spyLockUntil = Date.now() + 550;
        if (history.replaceState) history.replaceState(null, "", "#" + id);
        var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        var focusEl = target.tagName === "DETAILS" ? (target.querySelector("summary") || target) : target;
        if (focusEl && focusEl.tabIndex < 0 && !focusEl.hasAttribute("tabindex")) {
          focusEl.setAttribute("tabindex", "-1");
        }
        if (focusEl && focusEl.focus) focusEl.focus({ preventScroll: true });
      });
    });

    var mobToc = document.querySelector(".iv-mobile-toc");
    if (mobToc) {
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && mobToc.open) {
          mobToc.open = false;
          var sum = mobToc.querySelector("summary");
          if (sum) sum.focus();
        }
      });
      document.addEventListener("click", function (e) {
        if (mobToc.open && !mobToc.contains(e.target)) {
          mobToc.open = false;
        }
      });
    }

    function updateSpy() {
      if (!tocTargets.length || Date.now() < spyLockUntil) return;
      var atBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 24);
      if (atBottom) {
        setActive(tocTargets[tocTargets.length - 1].id);
        return;
      }
      var curId = tocTargets[0].id;
      for (var i = 0; i < tocTargets.length; i++) {
        if (tocTargets[i].el.getBoundingClientRect().top <= 136) {
          curId = tocTargets[i].id;
        }
      }
      setActive(curId);
    }

    var rafId = 0;
    window.addEventListener("scroll", function () {
      if (rafId) return;
      rafId = requestAnimationFrame(function () { rafId = 0; updateSpy(); });
    }, { passive: true });

    function openHashTarget() {
      var hash = window.location.hash ? window.location.hash.slice(1) : "";
      if (hash) {
        var t = expandTargetById(hash);
        if (t) {
          setActive(hash);
          spyLockUntil = Date.now() + 300;
          t.scrollIntoView({ behavior: "auto", block: "start" });
          return;
        }
      }
      updateSpy();
    }
    window.addEventListener("hashchange", openHashTarget);
    openHashTarget();
  }

  /* ---- question page keyboard shortcuts: Alt+[ prev, Alt+] next, Alt+E expand, Alt+C collapse ---- */
  if (document.querySelector(".iv-q-page")) {
    document.addEventListener("keydown", function (e) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (document.activeElement && document.activeElement.isContentEditable)) return;
      if (e.code === "BracketLeft") {
        var prev = document.querySelector('.iv-q-pager a[rel="prev"], .iv-rail-pager a[rel="prev"]');
        if (prev) { e.preventDefault(); prev.click(); }
      } else if (e.code === "BracketRight") {
        var next = document.querySelector('.iv-q-pager a[rel="next"], .iv-rail-pager a[rel="next"]');
        if (next) { e.preventDefault(); next.click(); }
      } else if (e.code === "KeyE") {
        e.preventDefault();
        answers().forEach(function (d) { d.open = true; });
        syncActionButtons();
      } else if (e.code === "KeyC") {
        e.preventDefault();
        answers().forEach(function (d) { d.open = false; });
        syncActionButtons();
      }
    });
  }
})();
