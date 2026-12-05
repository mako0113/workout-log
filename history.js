/* A2.1 訓練歷史：月曆＋這個月有練的日子（新到舊） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var month;   // "YYYY-MM"

  function keysWithData(d) { return Object.keys(d.log).filter(function (k) { return d.log[k] && d.log[k].length; }).sort(); }
  function monthOf(key) { return key.slice(0, 7); }
  function shift(m, n) { var p = m.split("-"); var dt = new Date(+p[0], +p[1] - 1 + n, 1); return dt.getFullYear() + "-" + (dt.getMonth() < 9 ? "0" : "") + (dt.getMonth() + 1); }

  function render() {
    var d = WT.load();
    var all = keysWithData(d);
    var coach = WT.coachDays(d);
    var today = WT.trainingDay(d);
    var thisMonth = monthOf(today);
    var empty = !all.length && !Object.keys(coach).length;

    // 還沒有任何紀錄（A2.1-2）
    ["cal", "by-ex", "days"].forEach(function (id) { $(id).hidden = empty; });
    $("hist-empty").hidden = !empty;
    if (empty) { $("hist-sum").textContent = "還沒有紀錄"; return; }

    if (!month) month = sessionStorage.getItem("wt-hist-month") || thisMonth;
    if (month > thisMonth) month = thisMonth;
    sessionStorage.setItem("wt-hist-month", month);
    var y = +month.slice(0, 4), m = +month.slice(5, 7);

    var days = all.filter(function (k) { return monthOf(k) === month; });
    var coachIn = Object.keys(coach).filter(function (k) { return monthOf(k) === month; });
    var trained = days.concat(coachIn.filter(function (k) { return days.indexOf(k) === -1; })).sort().reverse();
    $("hist-sum").textContent = m + " 月練了 " + trained.length + " 天" + (coachIn.length ? "，其中 " + coachIn.length + " 天是教練課" : "");

    // 月曆（星期一開始）
    $("cal").setAttribute("aria-label", m + " 月訓練月曆");
    $("cal").querySelector(".month-cal__title").textContent = y + " 年 " + m + " 月";
    var prev = $("cal").querySelector('[aria-label="上個月"]'), next = $("cal").querySelector('[aria-label="下個月"]');
    prev.disabled = !all.some(function (k) { return monthOf(k) < month; }) && !Object.keys(coach).some(function (k) { return monthOf(k) < month; });
    next.disabled = month >= thisMonth;
    var first = new Date(y, m - 1, 1), lastDay = new Date(y, m, 0).getDate();
    var lead = (first.getDay() + 6) % 7;
    var cells = ["一", "二", "三", "四", "五", "六", "日"].map(function (w) { return '<span class="month-cal__dow">' + w + "</span>"; });
    for (var i = 0; i < lead; i += 1) cells.push("<span></span>");
    for (var dnum = 1; dnum <= lastDay; dnum += 1) {
      var key = month + "-" + (dnum < 10 ? "0" : "") + dnum;
      var has = trained.indexOf(key) !== -1;
      var cls = "month-cal__day" + (has ? " is-done" : "") + (coach[key] ? " is-coach" : "") + (key === today ? " is-today" : "");
      cells.push(has
        ? '<button type="button" class="' + cls + '" aria-label="' + m + " 月 " + dnum + " 日，有訓練" + (coach[key] ? "（教練課）" : "") + '" data-day="' + key + '">' + dnum + "</button>"
        : '<span class="' + cls + '">' + dnum + "</span>");
    }
    $("cal").querySelector(".month-cal__grid").innerHTML = cells.join("");

    // 這個月的清單
    $("sec-days").textContent = m + " 月";
    $("days").querySelector(".section-head__meta").textContent = trained.length + " 天";
    $("days").querySelector(".list").innerHTML = trained.map(function (k) {
      var own = d.log[k] || [];
      var cls = coach[k] ? (d.coach || []).find(function (c) { return c.id === coach[k]; }) : null;
      var s = WT.daySummary(d, own.length ? own : cls ? cls.entries : []);   // 只有教練課的那天：照那堂課的部位與動作數
      var dt = WT.dateOf(k);
      return '<li class="list-row record-row"><button type="button" class="record-row__hit" data-day="' + k + '"><span class="list-row__main">' +
        '<span class="list-row__title">' + WT.labelShort(k) + "（" + WT.DOW[dt.getDay()] + "）・" + WT.esc(s.theme) + "</span>" +
        '<span class="list-row__sub">' + s.text + "</span></span>" +
        (coach[k] ? '<span class="badge">教練課</span>' : "") + '<span class="list-row__chevron" aria-hidden="true"></span></button></li>';
    }).join("") || '<li class="list-row"><p class="list-row__sub">這個月還沒有紀錄</p></li>';
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-day]");
    if (t) {
      var k = t.getAttribute("data-day"), d = WT.load(), cid = WT.coachDays(d)[k];
      if (cid && !(d.log[k] || []).length) WT.go("coach-detail.html", { id: cid });   // 只有教練課的那天（今天也一樣）：直接看那堂課
      else if (k === WT.trainingDay(d)) WT.go("today.html");
      else WT.go("day.html", { day: k });
      return;
    }
    if (e.target.closest('[aria-label="上個月"]')) { month = shift(month, -1); render(); }
    else if (e.target.closest('[aria-label="下個月"]')) { month = shift(month, 1); render(); }
    else if (e.target.closest("#by-ex .record-row__hit")) WT.toast("依動作看進步之後再做");
  });

  render();
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
})();
