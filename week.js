/* C1.1 本週菜單建議：選練習日 → 複製給 Claude（免費版聊天即可）→ 把回覆貼回來讀入 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var W = ["一", "二", "三", "四", "五", "六", "日"];   // 0＝星期一
  var picked = [], planDays = [], replanning = false;

  function ctx() {
    var d = WT.load(), today = WT.trainingDay(d), monday = WT.mondayOf(today);
    var ti = Math.round((WT.dateOf(today) - WT.dateOf(monday)) / 86400000);
    return { d: d, today: today, monday: monday, ti: ti, plan: WT.weekPlan(d), coach: WT.coachSorted(d) };
  }
  function dayKey(c, i) { return WT.addDays(c.monday, i); }
  function status(c, i) {   // 已練／沒練／進行中（只看排了動作的練習日）
    var day = c.plan.days[i];
    if (!day || !day.items.length) return "";
    if (i === c.ti) return "進行中";
    if (i > c.ti) return "";
    return (c.d.log[dayKey(c, i)] || []).length || WT.coachDays(c.d)[dayKey(c, i)] ? "已練" : "沒練";
  }

  function render() {
    var c = ctx();
    $("week-sub").textContent = WT.labelShort(c.monday) + "（一）～ " + WT.labelShort(WT.addDays(c.monday, 6)) + "（日）・參考教練課與全部紀錄";
    var few = c.coach.length < 3 && !c.plan;
    $("week-few").hidden = !few;
    if (few) {
      $("week-few").querySelector(".empty__title").textContent = "再記 " + (3 - c.coach.length) + " 堂教練課就能排菜單";
      $("week-few").querySelector(".empty__desc").textContent = "菜單建議要參考至少 3 堂教練課，目前記了 " + c.coach.length + " 堂";
    }
    ["week-days", "today-card", "week-sec"].forEach(function (id) { $(id).hidden = !c.plan; });
    $("week-none").hidden = !!c.plan || few;
    if (!c.plan) return;

    $("days-text").textContent = "練習日：" + c.plan.trainDays.map(function (i) { return W[i]; }).join("、");
    var t = c.plan.days[c.ti];
    $("today-title").textContent = "今天 " + WT.labelShort(c.today) + "（" + W[c.ti] + "）：" + (t.items.length ? t.title : "休息");
    $("today-sub").textContent = t.items.length ? t.items.length + " 個動作" : "今天休息，想動的話可以自己加有氧";
    $("start-today").hidden = !t.items.length;
    $("week-list").innerHTML = c.plan.days.map(function (day, i) {
      var st = status(c, i), rest = !day.items.length;
      return '<li class="list-row record-row"><button type="button" class="record-row__hit" data-day="' + i + '"><span class="list-row__main">' +
        '<span class="list-row__title">週' + W[i] + " " + WT.labelShort(dayKey(c, i)) + "・" + WT.esc(rest ? "休息" : day.title) + "</span>" +
        '<span class="list-row__sub">' + (rest ? "可以自己加有氧" : day.items.length + " 個動作") + "</span></span>" +
        (st ? '<span class="list-row__value">' + st + "</span>" : "") + '<span class="list-row__chevron" aria-hidden="true"></span></button></li>';
    }).join("");
  }

  // ---- 練習日面板 ----
  function renderChips() {
    $("day-chips").innerHTML = W.map(function (w, i) { return '<button type="button" class="chip" aria-pressed="' + (picked.indexOf(i) !== -1) + '" data-wd="' + i + '">' + w + "</button>"; }).join("");
  }
  function openDays(editing) {
    var c = ctx();
    replanning = !!editing;
    picked = (c.plan ? c.plan.trainDays : c.d.week && c.d.week.trainDays ? c.d.week.trainDays : [0, 1, 2, 4, 5]).slice();   // 預設帶上週
    $("sheet-days-title").textContent = editing ? "修改這週的練習日" : "這週練哪幾天？";
    $("days-help").textContent = editing ? "已經練過的天不會變，只重排還沒練的天。" : "先帶上週的練習日，可以直接改；沒選的天是休息。";
    $("do-generate").textContent = editing ? "下一步：交給 Claude 重排" : "下一步：交給 Claude 排";
    $("days-error").hidden = true;
    renderChips();
    WT.openSheet($("sheet-days"));
  }
  $("day-chips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-wd]"); if (!b) return;
    var i = Number(b.getAttribute("data-wd")), k = picked.indexOf(i);
    if (k === -1) picked.push(i); else picked.splice(k, 1);
    picked.sort(); $("days-error").hidden = true; renderChips();
  });
  $("do-generate").addEventListener("click", function () {
    if (!picked.length) { $("days-error").hidden = false; return; }
    WT.closeSheet($("sheet-days"));
    var days = picked.slice();
    setTimeout(function () { openClaude(days); }, 250);
  });

  // ---- 交給 Claude：組出要複製的內容 ----
  function coachText(cl) {
    return WT.labelShort(cl.date) + " " + WT.daySummary(WT.load(), cl.entries).theme + "：" + WT.groupDay(cl.entries).map(function (g) {
      return g.ex + " " + g.entries.map(function (e) { return g.cardio ? e.min + " 分鐘" : e.kg + "kg×" + e.sets + "組×" + e.reps + "下"; }).join("、");
    }).join("；");
  }
  /** 每個動作的全部紀錄（自主訓練＋教練課）：次數、最近一次、最重（或最長）、單次最多組數 */
  function historyText(d) {
    var st = {};
    function add(day, list) {
      WT.groupDay(list).forEach(function (g) {
        var s = st[g.ex] = st[g.ex] || { ex: g.ex, n: 0, last: null, best: null, maxSets: 0, cardio: g.cardio };
        s.n += 1;
        if (!s.last || day >= s.last.day) s.last = { day: day, g: g };
        var sets = 0;
        g.entries.forEach(function (e) {
          sets += Number(e.sets || 0);
          var v = g.cardio ? Number(e.min || 0) : Number(e.kg || 0);
          if (!s.best || v > s.best.v) s.best = { v: v, e: e, day: day };
        });
        if (sets > s.maxSets) s.maxSets = sets;
      });
    }
    Object.keys(d.log).forEach(function (k) { add(k, d.log[k]); });
    (d.coach || []).forEach(function (cl) { if (cl.date) add(cl.date, cl.entries); });
    function one(e, cardio) { return cardio ? e.min + " 分鐘" : e.kg + "kg×" + e.sets + "組×" + e.reps + "下"; }
    return Object.keys(st).map(function (k) { return st[k]; }).sort(function (a, b) { return b.n - a.n; }).map(function (s) {
      var ex = WT.findExercise(d, s.ex);
      return "- " + s.ex + (ex ? "（" + ex.part + "）" : "") + "：練過 " + s.n + " 次；最近 " + WT.labelShort(s.last.day) + " " +
        s.last.g.entries.map(function (e) { return one(e, s.cardio); }).join("、") +
        (s.cardio ? "；最長 " : "；最重 ") + one(s.best.e, s.cardio) + "（" + WT.labelShort(s.best.day) + "）" +
        (s.cardio ? "" : "；單次最多 " + s.maxSets + " 組");
    }).join("\n");
  }
  function keepDays(c) { return replanning && c.plan ? c.plan.days.map(function (x, i) { return status(c, i) === "已練" ? i : -1; }).filter(function (i) { return i >= 0; }) : []; }
  function buildPrompt(days) {
    var c = ctx(), recent = c.coach.slice(0, 4), keep = keepDays(c);
    var names = c.d.exercises.map(function (e) { return e.name; }).join("、");
    return [
      "請依我的教練課和全部訓練紀錄，幫我排 " + WT.labelShort(c.monday) + "～" + WT.labelShort(WT.addDays(c.monday, 6)) + " 這週的重量訓練菜單。",
      "練習日：週" + days.map(function (i) { return W[i]; }).join("、週") + "；其他天休息。",
      keep.length ? "已經練過、不要動的天：" + keep.map(function (i) { return "週" + W[i]; }).join("、") + "。" : "",
      "最近 " + recent.length + " 堂教練課（看動作怎麼搭配）：",
      recent.map(function (cl) { return "- " + coachText(cl); }).join("\n"),
      "我全部紀錄裡每個動作的狀況（自主訓練＋教練課，依次數多到少）：",
      historyText(c.d),
      "盡量只用我動作清單裡的動作：" + names + "。",
      "每個練習日 4～6 個動作；建議數字參考最近一次和最重紀錄，組數不要超過單次最多組數太多。",
      "請只回一段 JSON，不要其他文字，格式：",
      '{"days":[{"dow":"一","title":"胸＋三頭","items":[{"ex":"槓鈴臥推","kg":50,"sets":4,"reps":8}]}]}',
      "一定要 7 天（週一到週日）；休息日寫 {\"dow\":\"四\",\"title\":\"休息\",\"items\":[]}；有氧和其他（瑜珈、皮拉提斯等）動作用 {\"ex\":\"跑步機\",\"min\":20}。",
    ].filter(Boolean).join("\n");
  }
  function openClaude(days) {
    var c = ctx();
    planDays = days.slice();
    $("sheet-claude-title").textContent = replanning ? "交給 Claude 重排" : "交給 Claude 排菜單";
    $("prompt-sum").textContent = "內容包含：練習日" + days.map(function (i) { return W[i]; }).join("、") + "；最近 " + Math.min(4, c.coach.length) + " 堂教練課（" + c.coach.slice(0, 4).map(function (x) { return WT.labelShort(x.date); }).join("、") + "）；全部紀錄裡每個動作的次數、最近一次、最重紀錄、最多組數；回覆格式";
    $("claude-reply").value = "";
    setReplyError("");
    $("copy-prompt").textContent = "複製給 Claude";
    WT.openSheet($("sheet-claude"));
  }
  function setReplyError(msg) { WT.setFieldError($("claude-reply"), msg); }
  $("copy-prompt").addEventListener("click", function () {
    var text = buildPrompt(planDays), btn = this;
    var done = function () { btn.textContent = "已複製"; WT.toast("已複製，到 Claude 聊天貼上送出"); };
    var fail = function () { WT.toast("沒辦法自動複製，請長按下方文字全選複製"); $("claude-reply").value = text; $("claude-reply").select(); };
    // 用 https 或 localhost 開時用剪貼簿 API；用區網位址（http）開時 API 被擋，改用舊方法
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () { if (fallbackCopy(text)) done(); else fail(); });
    else if (fallbackCopy(text)) done(); else fail();
  });
  function fallbackCopy(text) {
    var t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
    document.body.appendChild(t);
    t.focus(); t.select(); t.setSelectionRange(0, text.length);   // iPhone 要 setSelectionRange 才選得到
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    t.remove(); return ok;
  }
  $("claude-reply").addEventListener("input", function () { setReplyError(""); });

  // 讀入：找第一個 { 到最後一個 } 當 JSON；要有 7 天、每天有 title 與 items
  function parseReply(raw) {
    var a = raw.indexOf("{"), b = raw.lastIndexOf("}");
    if (a < 0 || b < a) return null;
    try { var j = JSON.parse(raw.slice(a, b + 1)); } catch (e) { return null; }
    if (!j || !Array.isArray(j.days) || j.days.length !== 7) return null;
    if (!j.days.every(function (x) { return x && typeof x.title === "string" && Array.isArray(x.items); })) return null;
    return j.days.map(function (x) {
      return { title: x.title, items: x.items.filter(function (it) { return it && it.ex; }).map(function (it) {
        var o = { ex: String(it.ex) };
        ["kg", "sets", "reps", "min", "inc", "spd", "res", "dist"].forEach(function (k) { if (it[k] != null && it[k] !== "") o[k] = String(it[k]); });
        if (o.min && !o.kg) o.cardio = true;
        return o;
      }) };
    });
  }
  $("form-claude").addEventListener("submit", function (e) {
    e.preventDefault();
    var raw = $("claude-reply").value.trim();
    if (!raw) { setReplyError("請先貼上 Claude 的回覆"); $("claude-reply").focus(); return; }
    var days = parseReply(raw);
    if (!days) { setReplyError("看不懂這段內容。請從 Claude 回覆整段複製（開頭是 {、結尾是 }）；還是不行就按上面重新複製，再問一次。"); return; }
    var c = ctx();
    var keep = keepDays(c);
    keep.forEach(function (i) { days[i] = c.plan.days[i]; });   // 已練過的天不變
    for (var i = 0; i < 7; i += 1) if (planDays.indexOf(i) === -1 && keep.indexOf(i) === -1) days[i] = { title: "休息", items: [] };   // 沒選的天一律休息
    c.d.week = { start: c.monday, trainDays: planDays.slice(), days: days, generatedAt: Date.now() };
    if (c.d.suggest && c.d.suggest.fromWeek) delete c.d.suggest;   // 重排後今天建議跟著換
    if (!WT.save(c.d)) { setReplyError("存不進手機，清出一些空間後再試一次"); return; }
    WT.closeSheet($("sheet-claude"));
    render();
    WT.toast(replanning ? "還沒練的天重排好了" : "這週的菜單排好了");
  });

  // ---- 其他按鈕 ----
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-day]");
    if (t) { WT.go("week-day.html", { day: t.getAttribute("data-day") }); return; }
    if (e.target.closest("#edit-days")) openDays(true);
    else if (e.target.closest("#week-start")) openDays(false);
    else if (e.target.closest("#regen")) $("alert-C1-1-6").hidden = false;
    else if (e.target.closest("#alert-C1-1-6 .alert__btn--primary")) { $("alert-C1-1-6").hidden = true; replanning = true; setTimeout(function () { openClaude(ctx().plan.trainDays.slice()); }, 150); }
    else if (e.target.closest("#alert-C1-1-6 .alert__btn")) $("alert-C1-1-6").hidden = true;
    else if (e.target.closest("#start-today")) {
      var c = ctx(), done = (c.d.log[c.today] || []).map(function (x) { return x.ex; });
      WT.todaySuggest(c.d, c.plan.days[c.ti].items.filter(function (it) { return done.indexOf(it.ex) === -1; }));
      c.d.suggest.fromWeek = true; c.d.suggestTitle = c.plan.days[c.ti].title;
      if (WT.save(c.d)) WT.go("today.html");
    }
    var sh = e.target.closest(".sheet-layer");
    if (sh && (e.target === sh || e.target.closest(".sheet__close"))) WT.closeSheet(sh);
  });

  render();
  // 每週一第一次打開（這週還沒排、教練課夠）：直接拉起練習日面板
  var c0 = ctx();
  if (!c0.plan && c0.coach.length >= 3) setTimeout(function () { openDays(false); }, 300);
  window.addEventListener("pageshow", function (e) { if (e.persisted) render(); });
})();
