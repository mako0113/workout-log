/* A1.2 記錄動作
   - 新增：?ex=帶入動作；?day=日期（補記過去某天）；?sug=今天建議第幾項（從建議的「修改」進來，帶入建議數字，存好後移除該建議）
   - 修改：?day=日期&edit=第幾筆
   - 教練課模式：?coach=1（加進正在記的那一堂教練課草稿；&edit=第幾筆 修改草稿裡的一筆） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var d = WT.load();
  var coachMode = WT.param("coach") === "1";
  var draft = coachMode ? WT.coachDraft() : null;
  var day = WT.param("day") || WT.trainingDay(d);
  var sugIdx = WT.param("sug") != null ? Number(WT.param("sug")) : null;
  var editIdx = WT.param("edit") != null ? Number(WT.param("edit")) : null;
  function srcList() { return coachMode ? draft.entries : (d.log[day] || []); }
  var editing = editIdx != null && srcList()[editIdx] ? srcList()[editIdx] : null;
  var WORD = coachMode ? "這堂課" : "今天";
  var current = "";   // 目前選的動作名稱

  // ---- 標題、按鈕 ----
  if (coachMode) {
    $("page-title").textContent = editing ? "修改教練課動作" : "加入教練課動作";
    $("save-record").textContent = editing ? "儲存" : "加入";
  } else if (editing) $("page-title").textContent = "修改紀錄";
  else if (day !== WT.trainingDay(d)) $("page-title").textContent = "補記 " + WT.labelShort(day);
  document.title = $("page-title").textContent + "｜運動紀錄";
  $("delete-entry").hidden = !editing;

  // ---- 選擇動作面板 ----
  var sheet = $("sheet-pick");
  function renderPick() {
    var q = $("pick-search").value.trim();
    var list = d.exercises.filter(function (e) { return !q || e.name.indexOf(q) !== -1; });
    $("pick-groups").innerHTML = WT.PARTS.map(function (p) {
      var items = WT.byStroke(list.filter(function (e) { return e.part === p; }));
      if (!items.length) return "";
      return '<section class="ex-pick-group" aria-label="' + p + '"><p class="list-group-title">' + p + '</p><div class="chips">' +
        items.map(function (e) { return '<button type="button" class="chip" data-pick="' + WT.esc(e.name) + '" aria-pressed="' + (e.name === current) + '">' + WT.esc(e.name) + "</button>"; }).join("") +
        "</div></section>";
    }).join("");
    $("pick-none").hidden = !!list.length;
    $("pick-q").textContent = q;
    sheet.querySelector(".search__clear").hidden = !q;
  }
  $("ex-trigger").addEventListener("click", function () { $("pick-search").value = ""; renderPick(); WT.openSheet(sheet); });
  $("pick-search").addEventListener("input", renderPick);
  sheet.querySelector(".search__clear").addEventListener("click", function () { $("pick-search").value = ""; renderPick(); $("pick-search").focus(); });
  sheet.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pick]");
    if (b) { choose(b.getAttribute("data-pick")); WT.closeSheet(sheet); return; }
    if (e.target.closest('[data-action="close-pick"]') || e.target === sheet) WT.closeSheet(sheet);
    if (e.target.closest('[data-action="manage-exercises"]')) WT.go("exercises.html", { from: "record", add: "1", name: $("pick-search").value.trim() });   // 直接打開新增動作，帶上搜尋的字
  });

  // ---- 選了動作：換欄位、帶預設值、欄位下方提示 ----
  function lastBefore(name) {   // 這天以前最後一次
    var days = Object.keys(d.log).filter(function (k) { return k < day || coachMode; }).sort().reverse();
    for (var i = 0; i < days.length; i += 1) {
      var l = d.log[days[i]].filter(function (e) { return e.ex === name; });
      if (l.length) return { day: days[i], e: l[l.length - 1] };
    }
    return null;
  }
  function setVals(e) {
    ["weight", "sets", "reps", "minutes", "incline", "speed", "resist", "dist"].forEach(function (id) { $(id).value = ""; });
    if (!e) { $("reps").value = "12"; return; }
    if (e.cardio || e.min) { $("minutes").value = e.min || ""; $("incline").value = e.inc || ""; $("speed").value = e.spd || ""; $("resist").value = e.res || ""; $("dist").value = e.dist || ""; }
    else { $("weight").value = e.kg || ""; $("sets").value = e.sets || ""; $("reps").value = e.reps || ""; }
  }
  function choose(name, keepValues) {
    current = name;
    var t = $("ex-trigger");
    t.textContent = name || "請選擇動作";
    t.classList.toggle("is-empty", !name);
    if (name) WT.setFieldError(t, "");
    var ex = WT.findExercise(d, name);
    var cardio = !!(ex && WT.isTimedPart(ex.part));
    $("weight-fields").hidden = cardio;
    $("cardio-fields").hidden = !cardio;
    var fields = (ex && ex.fields) || ["min", "inc", "spd"];
    ["inc", "spd", "res", "dist"].forEach(function (f) { $("f-" + f).hidden = fields.indexOf(f) === -1; });

    var same = srcList().filter(function (e, i) { return e.ex === name && !(editing && i === editIdx); });
    var prev = name ? lastBefore(name) : null;
    var help = $("last-time");
    if (!name) help.hidden = true;
    else {
      help.hidden = false;
      if (same.length) help.textContent = WORD + (editing ? "其他筆：" : "已記：") + same.map(WT.entryText).join("、") + (editing ? "" : "；儲存後會收在同一個動作底下");
      else if (prev) help.textContent = "上次 " + WT.labelShort(prev.day) + "：" + WT.entryText(prev.e);
      else help.textContent = "第一次記這個動作";
    }
    if (!keepValues) setVals(same.length ? same[same.length - 1] : prev ? prev.e : null);
  }

  // 一進頁
  var sug = sugIdx != null ? (WT.todaySuggest(d) || [])[sugIdx] : null;
  if (editing) { choose(editing.ex, true); setVals(editing); $("memo").value = editing.memo || ""; }
  else if (sug) { choose(sug.ex, true); setVals(sug); }
  else if (WT.param("ex")) choose(WT.param("ex"));
  else choose("");

  // 從動作清單新增完回來：新動作已選好（瀏覽器可能拿快取的舊畫面，所以重讀資料）
  function takePicked() {
    var name = sessionStorage.getItem("wt-picked");
    if (!name) return;
    sessionStorage.removeItem("wt-picked");
    d = WT.load();
    choose(name);
    WT.showFlash();
  }
  takePicked();
  window.addEventListener("pageshow", function (e) { if (e.persisted) takePicked(); });

  // 輸入時清掉該欄錯誤
  $("form-record").addEventListener("input", function (e) { if (e.target.classList.contains("input")) WT.setFieldError(e.target, ""); });

  // ---- 驗證（規則照 G1 欄位驗證規則） ----
  var INT1 = /^[1-9]\d*$/, DEC1 = /^\d+(\.\d)?$/, DEC2 = /^\d+(\.\d{1,2})?$/;   // 公斤可到小數點後 2 位（例：1.25 的槓片）
  function check(id, ok, msg) { var el = $(id); var v = WT.half(el.value); el.value = v; var bad = !ok(v); WT.setFieldError(el, bad ? msg : ""); return bad ? el : null; }
  function validate() {
    var errs = [];
    if (!current) { WT.setFieldError($("ex-trigger"), "請選擇動作"); errs.push($("ex-trigger")); }
    var cardio = WT.isCardio(d, current);
    if (current && !cardio) {
      errs.push(check("weight", function (v) { return DEC2.test(v); }, "請輸入公斤數，可到小數點後 2 位，徒手動作填 0"));
      errs.push(check("sets", function (v) { return INT1.test(v); }, "請輸入 1 以上的整數"));
      errs.push(check("reps", function (v) { return INT1.test(v); }, "請輸入 1 以上的整數"));
    }
    if (current && cardio) {
      errs.push(check("minutes", function (v) { return INT1.test(v); }, "請輸入 1 以上的整數分鐘"));
      if (!$("f-inc").hidden) errs.push(check("incline", function (v) { return !v || DEC1.test(v); }, "請輸入數字，可有一位小數"));
      if (!$("f-spd").hidden) errs.push(check("speed", function (v) { return !v || DEC1.test(v); }, "請輸入數字，可有一位小數"));
      if (!$("f-res").hidden) errs.push(check("resist", function (v) { return !v || INT1.test(v); }, "請輸入 1 以上的整數"));
      if (!$("f-dist").hidden) errs.push(check("dist", function (v) { return !v || DEC1.test(v); }, "請輸入公里數，可有一位小數"));
    }
    errs = errs.filter(Boolean);
    if (errs.length) { errs[0].scrollIntoView({ block: "center", behavior: "smooth" }); if (errs[0].focus) errs[0].focus({ preventScroll: true }); }
    return !errs.length;
  }

  // ---- 儲存 ----
  $("form-record").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) return;
    var btn = $("save-record"), label = btn.textContent; btn.textContent = "儲存中"; btn.disabled = true;
    var cardio = WT.isCardio(d, current);
    var entry = cardio
      ? { ex: current, cardio: true, min: $("minutes").value, inc: $("incline").value, spd: $("speed").value, res: $("resist").value, dist: $("dist").value }
      : { ex: current, kg: $("weight").value, sets: $("sets").value, reps: $("reps").value };
    Object.keys(entry).forEach(function (k) { if (entry[k] === "") delete entry[k]; });
    if ($("memo").value.trim()) entry.memo = $("memo").value.trim();

    if (coachMode) {   // 教練課：寫進這一堂的草稿，回記錄教練課
      if (editing) draft.entries[editIdx] = entry; else draft.entries.push(entry);
      WT.coachDraft(draft);
      WT.flash({ text: (editing ? "已更新" : "已加入") + current });
      WT.back("coach-record.html");
      return;
    }
    var list = d.log[day] = d.log[day] || [];
    if (editing) { entry.t = editing.t; list[editIdx] = entry; }
    else { entry.t = Date.now(); list.push(entry); }
    if (sug) WT.todaySuggest(d, (WT.todaySuggest(d) || []).filter(function (x, i) { return i !== sugIdx; }));
    if (!WT.save(d)) {
      d = WT.load();
      btn.textContent = label; btn.disabled = false;
      $("alert-save-fail").hidden = false;
      return;
    }
    WT.flash({ text: (editing ? "已更新" : "已記下") + current });
    WT.back(day === WT.trainingDay(d) ? "today.html" : "day.html?day=" + day);
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest('[data-action="close-alert"]')) $("alert-save-fail").hidden = true;
    if (e.target.closest('[data-action="back"]')) WT.back(coachMode ? "coach-record.html" : "today.html");
  });

  // ---- 刪除這筆（不跳確認，回上一頁可復原） ----
  $("delete-entry").addEventListener("click", function () {
    if (coachMode) {
      var r = draft.entries.splice(editIdx, 1)[0];
      WT.coachDraft(draft);
      WT.flash({ text: "已移除" + r.ex + "的一筆" });
      WT.back("coach-record.html");
      return;
    }
    var list = d.log[day];
    var removed = list.splice(editIdx, 1)[0];
    if (!WT.save(d)) { list.splice(editIdx, 0, removed); $("alert-save-fail").hidden = false; return; }
    WT.flash({ text: "已刪除" + removed.ex + "的一筆", undo: { day: day, idx: editIdx, entry: removed } });
    WT.back(day === WT.trainingDay(d) ? "today.html" : "day.html?day=" + day);
  });
})();
