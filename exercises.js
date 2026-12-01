/* A3.1 動作清單管理（?from=record＝從記錄動作進來，新增完直接帶回去） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var FIELD_NAMES = { inc: "坡度", spd: "速度", res: "阻力", dist: "距離" };
  var fromRecord = WT.param("from") === "record";
  var editingName = null;   // 修改中的動作名稱；null＝新增
  var part = "";

  function typeText(ex) {
    if (ex.part === "其他") return "其他（分鐘）";
    if (ex.part !== "有氧") return "重量訓練";
    var f = (ex.fields || ["min", "inc", "spd"]).filter(function (k) { return k !== "min"; }).map(function (k) { return FIELD_NAMES[k]; });
    return "有氧（分鐘" + (f.length ? "、" + f.join("、") : "") + "）";
  }

  function render() {
    var d = WT.load();
    var q = $("ex-search").value.trim();
    var none = !d.exercises.length;
    $("ex-search").closest(".search").hidden = none;
    $("ex-empty").hidden = !none;
    var list = d.exercises.filter(function (e) { return !q || e.name.indexOf(q) !== -1; });
    $("groups").innerHTML = WT.PARTS.map(function (p) {
      var items = WT.byStroke(list.filter(function (e) { return e.part === p; }));
      if (!items.length) return "";
      return '<section class="block" aria-label="' + p + '"><div class="section-head"><h2 class="section-head__title">' + p + '</h2><span class="section-head__meta">' + items.length + " 個</span></div>" +
        '<ul class="list">' + items.map(function (e) {
          var n = WT.esc(e.name);
          return '<li class="list-row"><div class="list-row__main"><p class="list-row__title">' + n + '</p><p class="list-row__sub">' + typeText(e) + "</p></div>" +
            '<div class="row list-row__act"><button type="button" class="btn btn--secondary btn--sm" data-act="edit" data-name="' + n + '" aria-label="修改 ' + n + '">修改</button>' +
            '<button type="button" class="btn btn--danger btn--sm" data-act="remove" data-name="' + n + '" aria-label="移除 ' + n + '">移除</button></div></li>';
        }).join("") + "</ul></section>";
    }).join("");
    $("no-result").hidden = none || !q || !!list.length;
    $("no-result-q").textContent = q;
    $("ex-search").closest(".search").querySelector(".search__clear").hidden = !q;
  }

  // ---- 新增／修改面板 ----
  var sheet = $("sheet-ex");
  function setPart(p) {
    part = p;
    $("ex-part").innerHTML = WT.PARTS.map(function (x) { return '<button type="button" class="chip" role="radio" aria-checked="' + (x === p) + '" aria-pressed="' + (x === p) + '" data-part="' + x + '">' + x + "</button>"; }).join("");
    $("ex-part-val").value = p;
    $("ex-type").textContent = p === "有氧" ? "類型：有氧（記分鐘，和下面勾選的數字）" : p === "其他" ? "類型：其他，例如瑜珈、皮拉提斯（記分鐘）" : "類型：重量訓練（記公斤、組數、每組次數）";
    $("cardio-opts").hidden = p !== "有氧";
    if (p) setErr($("ex-part"), "");
  }
  function setErr(el, msg) { WT.setFieldError(el, msg); }
  function openSheet(ex, presetName) {
    editingName = ex ? ex.name : null;
    $("sheet-ex-title").textContent = ex ? "修改動作" : "新增動作";
    $("save-ex").textContent = ex ? "儲存" : "新增";
    $("ex-name").value = ex ? ex.name : presetName || "";
    setPart(ex ? ex.part : "");
    var fields = ex ? ex.fields || ["min", "inc", "spd"] : ["min"];   // 新增時只預先勾分鐘
    $("cardio-opts").querySelectorAll(".check__box[value]").forEach(function (c) { c.checked = fields.indexOf(c.value) !== -1; });
    setErr($("ex-name"), ""); setErr($("ex-part"), "");
    sheet.querySelector(".notice--error").hidden = true;
    WT.openSheet(sheet);
  }
  $("ex-part").addEventListener("click", function (e) { var b = e.target.closest("[data-part]"); if (b) setPart(b.getAttribute("data-part")); });
  $("ex-name").addEventListener("input", function () { setErr($("ex-name"), ""); });
  sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest(".sheet__close")) WT.closeSheet(sheet); });

  $("form-ex").addEventListener("submit", function (e) {
    e.preventDefault();
    var d = WT.load();
    var name = $("ex-name").value.trim();
    var errs = 0;
    if (!name) { setErr($("ex-name"), "請輸入動作名稱"); errs += 1; }
    else if (d.exercises.some(function (x) { return x.name === name && x.name !== editingName; })) { setErr($("ex-name"), "已經有這個動作了，可以直接在記錄動作選它"); errs += 1; }
    if (!part) { setErr($("ex-part"), "請選擇部位"); errs += 1; }
    var formErr = sheet.querySelector(".notice--error");
    if (errs) { formErr.textContent = "有 " + errs + " 個欄位需要修改"; formErr.hidden = false; return; }
    formErr.hidden = true;

    var ex = { name: name, part: part };
    if (part === "其他") ex.fields = ["min"];
    else if (part === "有氧") ex.fields = ["min"].concat([].map.call($("cardio-opts").querySelectorAll(".check__box[value]:checked"), function (c) { return c.value; }));
    if (editingName) {
      var i = d.exercises.findIndex(function (x) { return x.name === editingName; });
      d.exercises[i] = ex;
      // 改了名稱：過去的紀錄跟著改，歷史才接得起來
      if (name !== editingName) Object.keys(d.log).forEach(function (k) { d.log[k].forEach(function (en) { if (en.ex === editingName) en.ex = name; }); });
    } else d.exercises.push(ex);
    if (!WT.save(d)) { formErr.textContent = "存不進手機，清出一些空間後再試一次"; formErr.hidden = false; return; }
    WT.closeSheet(sheet);
    if (fromRecord && !editingName) {
      sessionStorage.setItem("wt-picked", name);
      WT.flash({ text: "已新增" + name });
      WT.back("record.html?ex=" + encodeURIComponent(name));
      return;
    }
    $("ex-search").value = "";
    render();
    WT.toast((editingName ? "已更新" : "已新增") + name);
  });

  // ---- 列上的修改、移除；搜尋 ----
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (b) {
      var d = WT.load(), name = b.getAttribute("data-name");
      var i = d.exercises.findIndex(function (x) { return x.name === name; });
      if (i < 0) return;
      if (b.getAttribute("data-act") === "edit") { openSheet(d.exercises[i]); return; }
      var removed = d.exercises.splice(i, 1)[0];   // 移除：不跳確認，5 秒內可復原；過去的紀錄照樣保留動作名稱
      if (!WT.save(d)) return;
      render();
      WT.toast("已移除" + name, { label: "復原", onClick: function () {
        var d2 = WT.load(); d2.exercises.splice(i, 0, removed);
        if (WT.save(d2)) { render(); WT.toast("已復原"); }
      } });
      return;
    }
    if (e.target.closest("#open-add")) openSheet(null);
    else if (e.target.closest("#add-from-search")) openSheet(null, $("ex-search").value.trim());
    else if (e.target.closest(".search__clear")) { $("ex-search").value = ""; render(); $("ex-search").focus(); }
    else if (e.target.closest('.appbar [aria-label="返回"]')) WT.back(fromRecord ? "record.html" : "history.html");
  });
  $("ex-search").addEventListener("input", render);

  render();
  if (fromRecord && WT.param("add")) openSheet(null, WT.param("name") || "");
})();
