/* B1.1 教練課列表 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  function render() {
    var d = WT.load();
    var list = WT.coachSorted(d);
    $("coach-sum").textContent = list.length ? "已記 " + list.length + " 堂・菜單建議參考最近 " + Math.min(4, list.length) + " 堂" : "還沒有紀錄";
    $("class-list").hidden = !list.length;
    $("class-empty").hidden = !!list.length;
    $("class-list").innerHTML = list.map(function (c) {
      var s = WT.daySummary(d, c.entries);
      var dt = WT.dateOf(c.date);
      return '<li class="list-row record-row"><button type="button" class="record-row__hit" data-id="' + c.id + '">' +
        '<span class="date-chip" aria-hidden="true"><span class="date-chip__m">' + (dt.getMonth() + 1) + ' 月</span><span class="date-chip__d">' + dt.getDate() + "</span></span>" +
        '<span class="list-row__main"><span class="list-row__title">' + WT.esc(s.theme) + '</span><span class="list-row__sub">週' + WT.DOW[dt.getDay()] + "・" + s.count + " 個動作</span></span>" +
        '<span class="list-row__chevron" aria-hidden="true"></span></button></li>';
    }).join("");
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-id]");
    if (t) WT.go("coach-detail.html", { id: t.getAttribute("data-id") });
    else if (e.target.closest("#new-class")) { WT.coachDraft(null); WT.go("coach-record.html"); }
  });

  render();
  WT.showFlash(render);
  window.addEventListener("pageshow", function (e) { if (e.persisted) { render(); WT.showFlash(render); } });
})();
