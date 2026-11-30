/* A1.1 今天的訓練 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  function render() {
    var d = WT.load();
    var day = WT.trainingDay(d);
    var s = WT.daySummary(d, d.log[day] || []);

    // 頁首副標：日期・已記 N 個動作・有氧 N 分鐘（沒紀錄只顯示日期）
    $("today-sum").textContent = WT.labelLong(day) + (s.count ? "・已記 " + s.count + " 個動作" + (s.cardioMin ? "・有氧 " + s.cardioMin + " 分鐘" : "") : "");

    // 今天建議：來自本週菜單建議或某堂教練課的「照這堂菜單開始」；沒有 → 頁內提示「還沒有本週菜單建議」
    var sug = WT.todaySuggest(d), plan = WT.weekPlan(d);
    if (!sug && plan) {   // 本週菜單建議裡今天有排動作：帶進今天建議（今天已記過的不重複）
      var ti = Math.round((WT.dateOf(day) - WT.dateOf(WT.mondayOf(day))) / 86400000), pd = plan.days[ti];
      if (pd && pd.items.length) {
        var done = (d.log[day] || []).map(function (x) { return x.ex; });
        sug = WT.todaySuggest(d, pd.items.filter(function (it) { return done.indexOf(it.ex) === -1; }));
        d.suggest.fromWeek = true; d.suggestTitle = pd.title; WT.save(d);
      }
    }
    $("suggest-sec").hidden = !sug;
    $("no-menu").hidden = !!sug || !!plan;
    if (sug) {
      $("sec-suggest").textContent = "今天建議" + (d.suggestTitle ? "：" + d.suggestTitle : "");
      $("suggest-left").textContent = sug.length ? "還有 " + sug.length + " 項沒做" : "都做完了";
      $("suggest-list").innerHTML = sug.map(function (x, i) {
        return '<li class="list-row"><div class="list-row__main"><p class="list-row__title">' + WT.esc(x.ex) + '</p><p class="list-row__sub">' + WT.esc(WT.entryText(x)) + "</p></div>" +
          '<div class="row list-row__act"><button type="button" class="btn btn--secondary btn--sm" data-sug-edit="' + i + '">修改</button>' +
          '<button type="button" class="btn btn--secondary btn--sm" data-sug-done="' + i + '">完成</button></div></li>';
      }).join("");
      $("suggest-list").hidden = !sug.length;
    }

    // 已記的動作
    $("done-count").textContent = s.count + " 個";
    $("done-list").innerHTML = WT.groupsHTML(s.groups, true);
    $("done-list").hidden = !s.count;
    $("done-empty").hidden = !!s.count;
  }

  // 照建議直接記一筆：今天已有同一個動作就收在底下；建議移除；5 秒內可復原
  function quickLog(i) {
    var d = WT.load(), day = WT.trainingDay(d);
    var sug = (WT.todaySuggest(d) || []).slice(), item = sug[i];
    if (!item) return;
    if (!item.cardio && !item.kg) { WT.go("record.html", { sug: i }); return; }   // 建議沒寫公斤：先去填數字
    var entry = Object.assign({ t: Date.now() }, item);
    var list = d.log[day] = d.log[day] || [];
    list.push(entry);
    sug.splice(i, 1); WT.todaySuggest(d, sug);
    if (!WT.save(d)) { $("alert-save-fail") ? ($("alert-save-fail").hidden = false) : WT.toast("沒有存到：手機儲存空間可能不足"); return; }
    render();
    WT.toast("已記下" + item.ex, { label: "復原", onClick: function () {
      var d2 = WT.load(), l2 = d2.log[day] || [];
      var k = l2.findIndex(function (x) { return x.t === entry.t && x.ex === entry.ex; });
      if (k >= 0) l2.splice(k, 1);
      var s2 = (WT.todaySuggest(d2) || []).slice(); s2.splice(i, 0, item); WT.todaySuggest(d2, s2);
      if (WT.save(d2)) { render(); WT.toast("已復原"); }
    } });
  }

  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-edit]"))) WT.go("record.html", { day: WT.trainingDay(), edit: t.getAttribute("data-edit") });
    else if ((t = e.target.closest("[data-more]"))) WT.go("record.html", { ex: t.getAttribute("data-more") });
    else if ((t = e.target.closest("[data-sug-edit]"))) WT.go("record.html", { sug: t.getAttribute("data-sug-edit") });
    else if ((t = e.target.closest("[data-sug-done]"))) quickLog(Number(t.getAttribute("data-sug-done")));
    else if (e.target.closest('[data-action="add-exercise"]')) WT.go("record.html");
    else if (e.target.closest('[data-action="go-week"]')) WT.go("week.html");
  });

  render();
  WT.showFlash(render);
  // 按返回時瀏覽器可能直接拿快取的舊畫面：重畫並補上輕提示
  window.addEventListener("pageshow", function (e) { if (e.persisted) { render(); WT.showFlash(render); } });
})();
