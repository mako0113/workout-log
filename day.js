/* A2.2 某日訓練紀錄（?day=YYYY-MM-DD） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var day = WT.param("day") || WT.trainingDay();

  function render() {
    var d = WT.load();
    var list = d.log[day] || [];
    var s = WT.daySummary(d, list);
    var dt = WT.dateOf(day);
    $("day-title").textContent = WT.labelShort(day) + "（" + WT.DOW[dt.getDay()] + "）";
    document.title = WT.labelShort(day) + " 訓練紀錄｜自主訓練紀錄";
    $("day-theme").textContent = s.theme;
    $("day-sum").textContent = s.text;
    $("coach-note").hidden = !WT.coachDays(d)[day];

    // 這天的紀錄都刪掉了（A2.2-3）：清單換成空狀態
    $("day-sec").hidden = !s.count;
    $("day-empty").hidden = !!s.count;
    $("day-list").innerHTML = WT.groupsHTML(s.groups, false);
  }

  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-edit]"))) WT.go("record.html", { day: day, edit: t.getAttribute("data-edit") });
    else if (e.target.closest("#add-btn")) WT.go("record.html", { day: day });
    else if (e.target.closest("#go-coach")) WT.go("coach-detail.html", { id: WT.coachDays(WT.load())[day] });
    else if (e.target.closest('.appbar [aria-label="返回"]')) WT.back("history.html");
  });

  render();
  WT.showFlash(render);
  window.addEventListener("pageshow", function (e) { if (e.persisted) { render(); WT.showFlash(render); } });
})();
