/* B1.2 記錄教練課（?id＝修改既有的一堂）。日期、提醒、加入的動作都先放在草稿，去加動作再回來都還在 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var d = WT.load();
  var editId = WT.param("id");
  var orig = editId ? (d.coach || []).find(function (c) { return c.id === editId; }) : null;
  var draft = WT.coachDraft();
  function ymdSlash(k) { return k ? k.replace(/-/g, "/") : ""; }

  // 一進頁：修改＝草稿換成那一堂（同一堂的草稿已經在就沿用）；新的一堂日期預設今天
  if (orig && draft.id !== orig.id) draft = WT.coachDraft({ id: orig.id, date: orig.date, memo: orig.memo || "", entries: JSON.parse(JSON.stringify(orig.entries)) });
  if (!orig && draft.id) draft = WT.coachDraft({ date: "", memo: "", entries: [] });
  if (!draft.date) { draft.date = WT.keyOf(new Date()); WT.coachDraft(draft); }
  if (orig) { $("page-title").textContent = "修改教練課"; document.title = "修改教練課｜自主訓練紀錄"; }
  var start = JSON.stringify(orig ? { date: orig.date, memo: orig.memo || "", entries: orig.entries } : { date: WT.keyOf(new Date()), memo: "", entries: [] });

  function render() {
    draft = WT.coachDraft();
    $("coach-date").value = ymdSlash(draft.date);
    $("coach-memo").value = draft.memo || "";
    countMemo();
    var groups = WT.groupDay(draft.entries);
    $("ex-count").textContent = groups.length ? groups.length + " 個動作" : "";
    $("ex-list").innerHTML = WT.groupsHTML(groups, true);
    $("ex-list").hidden = !groups.length;
    $("ex-empty").hidden = !!groups.length;
  }
  function countMemo() { $("coach-memo").closest(".field").querySelector(".field__count").textContent = $("coach-memo").value.length + "／200"; }

  // ---- 上課日期：只收數字，打滿 8 碼自動補成 YYYY/MM/DD；日曆鈕開月曆面板 ----
  var dateEl = $("coach-date");
  function parseDate(v) {
    var m = WT.half(v).match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!m) return null;
    var dt = new Date(+m[1], +m[2] - 1, +m[3]);
    return dt.getMonth() === +m[2] - 1 ? WT.keyOf(dt) : null;
  }
  dateEl.addEventListener("input", function () {
    var digits = WT.half(dateEl.value).replace(/\D/g, "").slice(0, 8);
    if (digits.length === 8) dateEl.value = digits.slice(0, 4) + "/" + digits.slice(4, 6) + "/" + digits.slice(6);
    WT.setFieldError(dateEl, "");
    var k = parseDate(dateEl.value); draft.date = k || ""; WT.coachDraft(draft);
  });
  // 日曆鈕：一律從星期一開始的月曆面板；今天以後不能選
  var calBtn = document.querySelector(".date-field__btn");
  calBtn.addEventListener("click", function () {
    WT.pickDate({ title: "選擇上課日期", value: parseDate(dateEl.value) || "", max: WT.keyOf(new Date()), onPick: function (k) {
      dateEl.value = ymdSlash(k); dateEl.dispatchEvent(new Event("input"));
    } });
  });

  $("coach-memo").addEventListener("input", function () { draft.memo = $("coach-memo").value; WT.coachDraft(draft); countMemo(); });

  // ---- 加入動作、修改、再加一筆：去記錄動作（教練課模式） ----
  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-edit]"))) WT.go("record.html", { coach: 1, edit: t.getAttribute("data-edit") });
    else if ((t = e.target.closest("[data-more]"))) WT.go("record.html", { coach: 1, ex: t.getAttribute("data-more") });
    else if (e.target.closest("#add-ex")) { formErr(""); WT.go("record.html", { coach: 1 }); }
    else if (e.target.closest("#back-btn")) tryLeave();
    else if (e.target.closest("#alert-B1-2-3 .alert__btn--danger")) { WT.coachDraft(null); $("alert-B1-2-3").hidden = true; WT.back(orig ? "coach-detail.html?id=" + orig.id : "coach.html"); }
    else if (e.target.closest("#alert-B1-2-3 .alert__btn")) $("alert-B1-2-3").hidden = true;
  });
  // 返回：沒改任何東西就直接走；有改就先確認要不要放棄
  function tryLeave() {
    var now = JSON.stringify({ date: draft.date, memo: draft.memo || "", entries: draft.entries });
    if (now === start) { WT.coachDraft(null); WT.back(orig ? "coach-detail.html?id=" + orig.id : "coach.html"); }
    else $("alert-B1-2-3").hidden = false;
  }

  // ---- 儲存這堂課 ----
  function formErr(msg) { var p = $("form-coach").querySelector(".notice--error"); p.textContent = msg; p.hidden = !msg; }
  $("form-coach").addEventListener("submit", function (e) {
    e.preventDefault();
    var k = parseDate(dateEl.value), bad = false;
    if (!WT.half(dateEl.value)) { WT.setFieldError(dateEl, "請輸入上課日期"); bad = true; }
    else if (!k || k > WT.keyOf(new Date())) { WT.setFieldError(dateEl, "請輸入今天以前的日期，例：" + ymdSlash(WT.keyOf(new Date()))); bad = true; }
    if (!draft.entries.length) { formErr("至少要加入一個動作才能儲存"); bad = true; } else formErr("");
    if (bad) { (dateEl.closest(".field").classList.contains("is-error") ? dateEl : $("add-ex")).scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    var btn = $("save-coach"); btn.textContent = "儲存中"; btn.disabled = true;
    d = WT.load(); d.coach = d.coach || [];
    var c = { id: orig ? orig.id : "c" + Date.now(), date: k, memo: (draft.memo || "").trim(), entries: draft.entries, created: orig ? orig.created : Date.now() };
    if (orig) d.coach = d.coach.map(function (x) { return x.id === orig.id ? c : x; }); else d.coach.push(c);
    if (!WT.save(d)) { btn.textContent = "儲存這堂課"; btn.disabled = false; formErr("存不進手機，清出一些空間後再試一次"); return; }
    WT.coachDraft(null);
    WT.flash({ text: orig ? "已更新這堂教練課" : "已記下這堂教練課" });
    if (orig) WT.back("coach-detail.html?id=" + c.id);
    else location.replace("coach-detail.html?id=" + c.id);   // 新的一堂：換成詳情（返回回教練課列表）
  });

  render();
  WT.showFlash();
  window.addEventListener("pageshow", function (e) { if (e.persisted) { render(); WT.showFlash(); } });
})();
