/* C1.2 某日建議菜單（?day=0～6，0＝星期一）：替換、移除、加入動作；今天可以直接照這份開始練 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var W = ["一", "二", "三", "四", "五", "六", "日"];
  var i = Number(WT.param("day") || 0);
  var mode = null;   // 面板：{ swap: 第幾個 } 或 { add: true }

  function ctx() {
    var d = WT.load(), plan = WT.weekPlan(d);
    var today = WT.trainingDay(d), monday = WT.mondayOf(today);
    return { d: d, plan: plan, day: plan ? plan.days[i] : null, key: WT.addDays(monday, i), isToday: WT.addDays(monday, i) === today };
  }
  function lastOf(d, name, before) {   // 這天以前最後一次實際做的
    var days = Object.keys(d.log).filter(function (k) { return k < before; }).sort().reverse();
    for (var n = 0; n < days.length; n += 1) {
      var l = d.log[days[n]].filter(function (e) { return e.ex === name; });
      if (l.length) return WT.labelShort(days[n]) + "：" + WT.entryText(l[l.length - 1]);
    }
    return "";
  }

  function render() {
    var c = ctx();
    if (!c.plan) { WT.go("week.html"); return; }   // 這週還沒排（例：換週了）：回本週菜單
    var rest = !c.day.items.length;
    $("wd-title").textContent = "週" + W[i] + " " + WT.labelShort(c.key);
    document.title = $("wd-title").textContent + " 建議菜單｜運動紀錄";
    $("wd-theme").textContent = rest ? "休息" : c.day.title;
    $("wd-sub").textContent = rest ? "沒有安排動作" : c.day.items.length + " 個建議動作";
    $("wd-rest").hidden = !rest;
    $("wd-list").hidden = rest;
    $("wd-list").innerHTML = c.day.items.map(function (it, k) {
      var last = lastOf(c.d, it.ex, c.key), n = WT.esc(it.ex);
      return '<li class="list-row wd-row"><div class="list-row__main"><p class="list-row__title">' + n + '</p><p class="list-row__sub">建議 ' + WT.esc(WT.entryText(it)) + "</p>" +
        (last ? '<p class="list-row__sub">上次 ' + WT.esc(last) + "</p>" : "") + "</div>" +
        '<div class="row list-row__act"><button type="button" class="btn btn--secondary btn--sm" data-swap="' + k + '" aria-label="替換 ' + n + '">替換</button>' +
        '<button type="button" class="btn btn--danger btn--sm" data-remove="' + k + '" aria-label="移除 ' + n + '">移除</button></div></li>';
    }).join("");
    $("wd-foot").hidden = !(c.isToday && !rest);   // 只在今天、而且有動作時
  }
  function saveDay(c, msg, undo) {
    if (!WT.save(c.d)) { WT.toast("存不進手機，清出一些空間後再試一次"); return; }
    render();
    if (msg) WT.toast(msg, undo || null);
  }

  // ---- 替換／加入面板 ----
  var sheet = $("sheet-swap");
  function renderPick() {
    var d = WT.load(), q = $("swap-search").value.trim();
    var list = d.exercises.filter(function (e) { return !q || e.name.indexOf(q) !== -1; });
    $("swap-groups").innerHTML = WT.PARTS.map(function (p) {
      var items = WT.byStroke(list.filter(function (e) { return e.part === p; }));
      if (!items.length) return "";
      return '<section class="ex-pick-group" aria-label="' + p + '"><p class="list-group-title">' + p + '</p><div class="chips">' +
        items.map(function (e) { return '<button type="button" class="chip" data-pick="' + WT.esc(e.name) + '">' + WT.esc(e.name) + "</button>"; }).join("") + "</div></section>";
    }).join("");
    $("swap-none").hidden = !!list.length;
    sheet.querySelector(".search__clear").hidden = !q;
  }
  function openPick(m) {
    mode = m;
    var c = ctx();
    $("sheet-swap-title").textContent = m.add ? "加入哪個動作？" : "把「" + c.day.items[m.swap].ex + "」換成？";
    $("swap-search").value = ""; renderPick(); WT.openSheet(sheet);
  }
  $("swap-search").addEventListener("input", renderPick);
  sheet.addEventListener("click", function (e) {
    if (e.target === sheet || e.target.closest(".sheet__close")) { WT.closeSheet(sheet); return; }
    if (e.target.closest(".search__clear")) { $("swap-search").value = ""; renderPick(); return; }
    var b = e.target.closest("[data-pick]"); if (!b) return;
    var name = b.getAttribute("data-pick"), c = ctx();
    if (c.day.items.some(function (it, k) { return it.ex === name && !(mode.swap === k); })) { WT.toast("這天已經有" + name + "了"); return; }
    var cardio = WT.isCardio(c.d, name);
    WT.closeSheet(sheet);
    if (mode.add) {
      c.day.items.push(cardio ? { ex: name, cardio: true, min: "20" } : { ex: name, kg: "", sets: "3", reps: "12" });
      if (c.day.title === "休息") c.day.title = "自主加練";
      saveDay(c, "已加入" + name);
    } else {
      var old = c.day.items[mode.swap];
      var nw = Object.assign({}, old, { ex: name });   // 公斤、組數、次數沿用原本的建議
      if (cardio && !nw.min) { nw = { ex: name, cardio: true, min: "20" }; } else if (!cardio && nw.cardio) { nw = { ex: name, kg: "", sets: "3", reps: "12" }; }
      c.day.items[mode.swap] = nw;
      saveDay(c, "已把" + old.ex + "換成" + name);
    }
  });

  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-swap]"))) openPick({ swap: Number(t.getAttribute("data-swap")) });
    else if ((t = e.target.closest("[data-remove]"))) {
      var k = Number(t.getAttribute("data-remove")), c = ctx(), removed = c.day.items.splice(k, 1)[0];
      saveDay(c, "已移除" + removed.ex, { label: "復原", onClick: function () { var c2 = ctx(); c2.day.items.splice(k, 0, removed); saveDay(c2, "已復原"); } });
    }
    else if (e.target.closest("#wd-add")) openPick({ add: true });
    else if (e.target.closest("#wd-start")) {
      var c3 = ctx(), done = (c3.d.log[c3.key] || []).map(function (x) { return x.ex; });
      WT.todaySuggest(c3.d, c3.day.items.filter(function (it) { return done.indexOf(it.ex) === -1; }));
      c3.d.suggest.fromWeek = true; c3.d.suggestTitle = c3.day.title;
      if (WT.save(c3.d)) WT.go("today.html");
    }
    else if (e.target.closest('.appbar [aria-label="返回"]')) WT.back("week.html");
  });

  render();
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
})();
