/* B1.3 教練課詳情（?id） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var id = WT.param("id");
  var c = null;

  function render() {
    var d = WT.load();
    c = (d.coach || []).find(function (x) { return x.id === id; }) || null;
    // 找不到這堂（已被刪除、舊連結）：整頁換成「找不到這堂教練課」（B1.3-2）
    ["memo-sec", "ex-sec", "del-class", "cd-foot"].forEach(function (k) { $(k).hidden = !c; });
    document.querySelector(".page-head").hidden = !c;
    $("cd-missing").hidden = !!c;
    if (!c) { $("cd-title").textContent = "教練課"; return; }
    var s = WT.daySummary(d, c.entries), dt = WT.dateOf(c.date);
    $("cd-title").textContent = WT.labelShort(c.date) + "（" + WT.DOW[dt.getDay()] + "）教練課";
    $("cd-theme").textContent = s.theme;
    $("cd-sum").textContent = s.count + " 個動作";
    $("memo-sec").hidden = !c.memo;
    $("cd-memo").textContent = c.memo || "";
    $("cd-list").innerHTML = WT.groupsHTML(s.groups, false, true);
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest('.appbar [aria-label="返回"]') || e.target.closest("#cd-missing .btn")) WT.back("coach.html");
    else if (e.target.closest("#edit-class")) { WT.coachDraft(null); WT.go("coach-record.html", { id: id }); }
    else if (e.target.closest("#del-class")) $("alert-B1-3-3").hidden = false;
    else if (e.target.closest("#alert-B1-3-3 .alert__btn--danger")) {
      var d = WT.load(); d.coach = (d.coach || []).filter(function (x) { return x.id !== id; });
      if (!WT.save(d)) { $("alert-B1-3-3").hidden = true; WT.toast("存不進手機，沒有刪除"); return; }
      WT.flash({ text: "已刪除這堂教練課" });
      location.replace("coach.html");
    }
    else if (e.target.closest("#alert-B1-3-3 .alert__btn")) $("alert-B1-3-3").hidden = true;
    else if (e.target.closest("#start-today")) {
      // 照這堂菜單開始：把這堂的重量訓練動作（每個動作取最後一筆）排進今天建議，今天已記的不重複排
      var d2 = WT.load(), done = (d2.log[WT.trainingDay(d2)] || []).map(function (x) { return x.ex; });
      var items = WT.groupDay(c.entries).filter(function (g) { return !g.cardio && done.indexOf(g.ex) === -1; }).map(function (g) {
        var last = g.entries[g.entries.length - 1]; return { ex: g.ex, kg: last.kg, sets: last.sets, reps: last.reps };
      });
      WT.todaySuggest(d2, items); d2.suggest.fromWeek = false;
      d2.suggestTitle = WT.daySummary(d2, c.entries).theme;
      if (WT.save(d2)) WT.toast("已把這堂的 " + items.length + " 個動作排進今天建議");
    }
  });

  render();
  WT.showFlash(render);
  window.addEventListener("pageshow", function (e) { if (e.persisted) { render(); WT.showFlash(render); } });
})();
