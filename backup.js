/* A4.1 備份與匯出：匯出試算表檔（CSV）、從匯出的檔匯入（重複的略過） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var HEAD = ["日期", "類型", "動作", "部位", "公斤", "組數", "每組次數", "分鐘", "坡度", "速度", "阻力", "距離", "備註"];
  var COLS = ["kg", "sets", "reps", "min", "inc", "spd", "res", "dist"];
  var DAY = 86400000;
  var pending = null;   // 待匯入：{ name, add: [{day, entry}], total, days, first, last }

  function allEntries(d) {   // 當日訓練＋教練課，每一筆一列
    var out = [];
    Object.keys(d.log).sort().forEach(function (k) { d.log[k].forEach(function (e) { out.push({ day: k, type: "自主訓練", e: e }); }); });
    (d.coach || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (c) {
      c.entries.forEach(function (e, i) { out.push({ day: c.date, type: "教練課", e: Object.assign({}, e, { memo: i === 0 ? c.memo || "" : "" }) }); });   // 這堂的提醒放在第一列的備註
    });
    return out;
  }
  function ymd(k) { var p = k.split("-"); return +p[0] + "/" + +p[1] + "/" + +p[2]; }

  function render() {
    var d = WT.load();
    var rows = allEntries(d);
    var days = Object.keys(d.log).filter(function (k) { return d.log[k].length; }).concat((d.coach || []).map(function (c) { return c.date; }))
      .filter(function (k, i, a) { return a.indexOf(k) === i; }).sort();
    var has = rows.length > 0;
    $("summary-list").hidden = !has;
    $("no-data").hidden = has;
    $("export-btn").disabled = !has;
    if (has) {
      $("v-days").textContent = days.length + " 天";
      $("v-count").textContent = rows.length + " 筆";
      $("v-first").textContent = ymd(days[0]);
      var ago = d.lastExport ? Math.floor((Date.now() - d.lastExport) / DAY) : 0;
      $("v-last").textContent = d.lastExport ? WT.labelShort(WT.keyOf(new Date(d.lastExport))) + "（" + (ago ? ago + " 天前" : "今天") + "）" : "還沒匯出過";
    }
    // 超過 30 天沒備份（或有紀錄但從沒匯出過）才提醒
    var gap = d.lastExport ? Math.floor((Date.now() - d.lastExport) / DAY) : null;
    $("remind").hidden = !has || (gap !== null && gap <= 30);
    $("remind").textContent = (gap === null ? "還沒備份過。" : "已經 " + gap + " 天沒有備份了。") + "換手機或清除瀏覽器資料時，存在這支手機裡的紀錄會不見。";
  }

  // ---- 匯出 ----
  function csvCell(v) { v = v == null ? "" : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function buildCSV(d) {
    var lines = [HEAD.join(",")];
    allEntries(d).forEach(function (r) {
      var ex = WT.findExercise(d, r.e.ex);
      lines.push([r.day, r.type, r.e.ex, ex ? ex.part : ""].concat(COLS.map(function (c) { return r.e[c] || ""; }), [r.e.memo || ""]).map(csvCell).join(","));
    });
    return "﻿" + lines.join("\r\n") + "\r\n";   // 開頭加 BOM，Excel 打開中文才不會亂碼
  }
  function showAlert(id, title, desc) {
    var a = $(id);
    if (title) a.querySelector(".alert__title").textContent = title;
    if (desc) a.querySelector(".alert__desc").textContent = desc;
    a.hidden = false;
  }
  $("export-btn").addEventListener("click", function () {
    var btn = this, d = WT.load();
    var count = allEntries(d).length;
    var name = "運動紀錄_" + WT.keyOf(new Date()) + ".csv";
    btn.textContent = "匯出中"; btn.disabled = true;
    var done = function (ok) {
      btn.textContent = "匯出紀錄"; btn.disabled = false;
      if (!ok) return;
      d.lastExport = Date.now(); WT.save(d); render();
      WT.toast("已匯出 " + count + " 筆紀錄");
    };
    try {
      var file = new File([buildCSV(d)], name, { type: "text/csv" });
      // 手機：交給分享／儲存面板；電腦或不支援分享檔案：直接下載
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: name }).then(function () { done(true); }, function (err) {
          if (err && err.name === "AbortError") done(false);   // 使用者自己取消，不算失敗
          else { done(false); showAlert("alert-A4-1-5"); }
        });
      } else {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(file); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        done(true);
      }
    } catch (e) { done(false); showAlert("alert-A4-1-5"); }
  });

  // ---- 匯入 ----
  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i += 1) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 1; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i += 1; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x !== ""; }); });
  }
  function sameEntry(a, b) { return a.ex === b.ex && COLS.every(function (c) { return String(a[c] || "") === String(b[c] || ""); }); }

  var picker = document.createElement("input");
  picker.type = "file"; picker.accept = ".csv,text/csv"; picker.hidden = true;
  document.body.appendChild(picker);
  $("import-btn").addEventListener("click", function () { picker.value = ""; picker.click(); });
  picker.addEventListener("change", function () {
    var f = picker.files && picker.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var rows = parseCSV(String(reader.result || ""));
      var ok = rows.length > 1 && rows[0].join(",") === HEAD.join(",") && rows.slice(1).every(function (r) { return /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && r[2]; });
      if (!ok) { showAlert("alert-A4-1-4"); return; }
      var d = WT.load(), add = [], days = {}, parts = {}, coachNew = {}, coachHave = WT.coachDays(d), coachDup = 0;
      rows.slice(1).forEach(function (r) {
        var e = { ex: r[2] };
        COLS.forEach(function (c, i) { if (r[4 + i]) e[c] = r[4 + i]; });
        if (e.min) e.cardio = true;
        if (r[12]) e.memo = r[12];
        days[r[0]] = 1; parts[r[2]] = r[3];
        if (r[1] === "教練課") {   // 教練課：同一天的列收成一堂；手機裡那天已有教練課就整堂略過
          if (coachHave[r[0]]) { coachDup += 1; return; }
          var c = coachNew[r[0]] = coachNew[r[0]] || { memo: "", entries: [] };
          if (e.memo) { if (!c.memo) c.memo = e.memo; delete e.memo; }
          c.entries.push(e); return;
        }
        var dup = (d.log[r[0]] || []).some(function (x) { return sameEntry(x, e); }) || add.some(function (x) { return x.day === r[0] && sameEntry(x.entry, e); });
        if (!dup) add.push({ day: r[0], entry: e });
      });
      var dk = Object.keys(days).sort();
      var total = rows.length - 1;
      var coachCount = Object.keys(coachNew).reduce(function (n, k) { return n + coachNew[k].entries.length; }, 0);
      pending = { add: add, parts: parts, coach: coachNew, n: add.length + coachCount };
      var lis = $("sheet-import").querySelectorAll(".list-row");
      lis[0].querySelector(".list-row__value").textContent = f.name;
      lis[1].querySelector(".list-row__sub").textContent = dk.length ? ymd(dk[0]) + " ～ " + WT.labelShort(dk[dk.length - 1]) + "，共 " + dk.length + " 天" : "";
      lis[1].querySelector(".list-row__value").textContent = total + " 筆";
      var skip = total - pending.n;
      lis[2].querySelector(".list-row__sub").textContent = skip ? "跟手機裡重複的 " + skip + " 筆會略過" : "沒有重複的紀錄";
      lis[2].querySelector(".list-row__value").textContent = pending.n + " 筆";
      $("do-import").textContent = pending.n ? "匯入 " + pending.n + " 筆" : "沒有新的紀錄";
      $("do-import").disabled = !pending.n;
      WT.openSheet($("sheet-import"));
    };
    reader.onerror = function () { showAlert("alert-A4-1-4"); };
    reader.readAsText(f, "utf-8");
  });
  $("do-import").addEventListener("click", function () {
    if (!pending) return;
    var btn = this; btn.textContent = "匯入中"; btn.disabled = true;
    var d = WT.load();
    d.coach = d.coach || [];
    Object.keys(pending.coach).forEach(function (k, i) {
      var c = pending.coach[k];
      d.coach.push({ id: "c" + (Date.now() + i), date: k, memo: c.memo, entries: c.entries, created: Date.now() + i });
      c.entries.forEach(function (en) { pending.add.push({ day: k, entry: en, coachOnly: true }); });   // 只為了下面補動作清單
    });
    pending.add.forEach(function (x) {
      if (x.coachOnly) { addExercise(d, x); return; }
      var en = Object.assign({ t: WT.dateOf(x.day).getTime() + 12 * 3600000 }, x.entry);
      (d.log[x.day] = d.log[x.day] || []).push(en);
      addExercise(d, x);
    });
    function addExercise(d, x) {
      if (!WT.findExercise(d, x.entry.ex) && pending.parts[x.entry.ex]) {   // 檔案裡有、清單裡沒有的動作：一起加回動作清單
        var ex = { name: x.entry.ex, part: pending.parts[x.entry.ex] };
        if (ex.part === "其他") ex.fields = ["min"];
        else if (ex.part === "有氧") ex.fields = ["min"].concat(["inc", "spd", "res", "dist"].filter(function (c) { return x.entry[c]; }));
        d.exercises.push(ex);
      }
    }
    if (!WT.save(d)) { WT.closeSheet($("sheet-import")); showAlert("alert-A4-1-5", "匯入失敗", "手機儲存空間可能不足，清出一些空間後再試一次；手機裡原本的紀錄沒有變。"); return; }
    var n = pending.n; pending = null;
    WT.closeSheet($("sheet-import"));
    render();
    WT.toast("已匯入 " + n + " 筆紀錄");
  });

  document.addEventListener("click", function (e) {
    var al = e.target.closest(".alert-layer");
    if (al && e.target.closest(".alert__btn")) al.hidden = true;
    var sh = $("sheet-import");
    if (e.target === sh || e.target.closest("#sheet-import .sheet__close")) { pending = null; WT.closeSheet(sh); }
    if (e.target.closest('.appbar [aria-label="返回"]')) WT.back("history.html");
  });

  render();
})();
