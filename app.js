/* 自主訓練紀錄｜共用程式：資料存在手機（localStorage）、換頁、輕提示、日期
   資料只存在這支手機的這個瀏覽器裡；清除瀏覽器資料會不見，要靠「備份與匯出」。 */
(function () {
  "use strict";

  var KEY = "wt-data-v1";
  var PARTS = ["胸", "背", "腿", "臀", "肩", "手臂", "核心", "有氧", "其他"];   // 有氧、其他（瑜珈、皮拉提斯…）記分鐘
  var START_EXERCISES = [
    { name: "槓鈴臥推", part: "胸" }, { name: "啞鈴飛鳥", part: "胸" }, { name: "伏地挺身", part: "胸" }, { name: "雙槓撐體", part: "胸" },
    { name: "引體向上", part: "背" }, { name: "滑輪下拉", part: "背" }, { name: "坐姿划船", part: "背" }, { name: "槓鈴划船", part: "背" }, { name: "單手啞鈴划船", part: "背" },
    { name: "深蹲", part: "腿" }, { name: "腿推", part: "腿" }, { name: "腿伸屈", part: "腿" }, { name: "腿後勾", part: "腿" }, { name: "提踵", part: "腿" },
    { name: "臀推", part: "臀" }, { name: "臀橋", part: "臀" },
    { name: "啞鈴肩推", part: "肩" }, { name: "側平舉", part: "肩" },
    { name: "啞鈴二頭彎舉", part: "手臂" }, { name: "繩索三頭下壓", part: "手臂" },
    { name: "棒式", part: "核心" }, { name: "捲腹", part: "核心" },
    { name: "跑步機", part: "有氧", fields: ["min", "inc", "spd"] },
  ];

  // ---- 資料 ----
  // { exercises: [{name, part, fields?}], log: { "YYYY-MM-DD": [ {ex, kg, sets, reps} 或 {ex, cardio:true, min, inc, spd, res, dist}, 另有 memo、t（記錄時間） ] } }
  function load() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { d = null; }
    if (!d) d = { exercises: JSON.parse(JSON.stringify(START_EXERCISES)), log: {} };
    if (!d.log) d.log = {};
    if (!d.exercises) d.exercises = JSON.parse(JSON.stringify(START_EXERCISES));
    if (!d.glute) {   // 新增「臀」部位（2026-12）：原本放在腿的臀推搬過去，只做一次
      d.exercises.forEach(function (e) { if (e.name === "臀推" && e.part === "腿") e.part = "臀"; });
      d.glute = 1;
    }
    return d;
  }
  /** 存檔；存不進去（空間不足等）回傳 false */
  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
  }
  function findExercise(d, name) {
    for (var i = 0; i < d.exercises.length; i += 1) if (d.exercises[i].name === name) return d.exercises[i];
    return null;
  }
  function isTimedPart(p) { return p === "有氧" || p === "其他"; }
  function isCardio(d, name) { var e = findExercise(d, name); return !!(e && isTimedPart(e.part)); }
  /** 動作依中文筆劃少到多排（繁中定序預設就是筆劃；不支援時退回一般排序） */
  var strokeCmp = (function () { try { var c = new Intl.Collator("zh-Hant-TW"); return c.compare; } catch (err) { return function (a, b) { return a.localeCompare(b); }; } })();
  function byStroke(list) { return list.slice().sort(function (a, b) { return strokeCmp(a.name, b.name); }); }

  // ---- 日期 ----
  var DOW = ["日", "一", "二", "三", "四", "五", "六"];
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function keyOf(dt) { return dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()); }
  function dateOf(key) { var p = key.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  /** 今天記在哪一天：凌晨 4 點前、且上一筆在 4 小時內 → 記在前一天（訓練跨過午夜） */
  function trainingDay(d) {
    var now = new Date();
    if (now.getHours() < 4) {
      var y = new Date(now); y.setDate(y.getDate() - 1);
      var list = (d || load()).log[keyOf(y)] || [];
      var last = list.reduce(function (m, e) { return Math.max(m, e.t || 0); }, 0);
      if (last && now.getTime() - last < 4 * 3600 * 1000) return keyOf(y);
    }
    return keyOf(now);
  }
  // 日期一律 mm/dd；要帶年份時 yyyy/mm/dd
  function labelLong(key) { var dt = dateOf(key); return labelShort(key) + "（" + DOW[dt.getDay()] + "）"; }
  function labelShort(key) { var dt = dateOf(key); return pad(dt.getMonth() + 1) + "/" + pad(dt.getDate()); }
  function labelYMD(key) { var dt = dateOf(key); return dt.getFullYear() + "/" + labelShort(key); }

  // ---- 文字 ----
  function esc(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function entryText(e) {
    if (e.cardio) {
      return e.min + " 分鐘" + (e.inc ? "・坡度 " + e.inc : "") + (e.spd ? "・速度 " + e.spd : "") + (e.res ? "・阻力 " + e.res : "") + (e.dist ? "・" + e.dist + " 公里" : "");
    }
    return e.kg + " 公斤・" + e.sets + " 組 × " + e.reps + " 下";
  }
  /** 把一天的紀錄依動作收成組（依第一筆記錄時間排），每筆帶 idx＝在當天陣列裡的位置 */
  function groupDay(list) {
    var groups = [], by = {};
    list.forEach(function (e, idx) {
      if (!by[e.ex]) { by[e.ex] = { ex: e.ex, cardio: !!e.cardio, entries: [] }; groups.push(by[e.ex]); }
      by[e.ex].entries.push(Object.assign({ idx: idx }, e));
    });
    return groups;
  }
  function totalText(g) {
    if (g.cardio) return "共 " + g.entries.reduce(function (n, e) { return n + Number(e.min || 0); }, 0) + " 分鐘";
    return "共 " + g.entries.reduce(function (n, e) { return n + Number(e.sets || 0); }, 0) + " 組";
  }
  var PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13 7l4 4" /></svg>';
  /** 一天的動作清單（同一個動作的多筆收在標題下）；withMore＝每組下面加「再加一筆」 */
  function groupsHTML(groups, withMore, readOnly) {
    return groups.map(function (g) {
      return '<li class="list-row ex-group"><div class="ex-group__main">' +
        '<div class="ex-group__head"><p class="list-row__title">' + esc(g.ex) + '</p><span class="ex-group__total">' + totalText(g) + "</span></div>" +
        '<ul class="ex-group__sets">' + g.entries.map(function (e) {
          var t = entryText(e);
          return '<li class="ex-group__set"><span>' + esc(t) + "</span>" +
            (readOnly ? "" : '<button type="button" class="icon-btn ex-group__edit" aria-label="修改 ' + esc(g.ex + " " + t) + '" data-edit="' + e.idx + '">' + PEN + "</button>") + "</li>";
        }).join("") + "</ul>" +
        (withMore ? '<button type="button" class="text-btn ex-group__add" data-more="' + esc(g.ex) + '">再加一筆</button>' : "") +
        "</div></li>";
    }).join("");
  }
  /** 一天的摘要：動作數、有氧分鐘、練的部位（例：背＋手臂；只有有氧＝有氧；沒有＝自主訓練） */
  function daySummary(d, list) {
    var groups = groupDay(list);
    // 有氧分鐘只算有氧；「其他」（瑜珈等）用動作名稱當部位顯示
    var cardioMin = list.filter(function (e) { var ex = findExercise(d, e.ex); return e.cardio && !(ex && ex.part === "其他"); }).reduce(function (n, e) { return n + Number(e.min || 0); }, 0);
    var parts = [];
    groups.forEach(function (g) { var ex = findExercise(d, g.ex); var p = ex ? ex.part : ""; if (p === "其他") p = g.ex; if (p && p !== "有氧" && parts.indexOf(p) === -1) parts.push(p); });
    var theme = parts.length ? parts.join("＋") : cardioMin ? "有氧" : "自主訓練";
    return { groups: groups, count: groups.length, cardioMin: cardioMin, theme: theme,
      text: groups.length + " 個動作" + (cardioMin ? "・有氧 " + cardioMin + " 分鐘" : "") };
  }
  /** 有上教練課的日子：{ 日期: 那堂課的 id } */
  function coachDays(d) { var s = {}; (d.coach || []).forEach(function (c) { if (c.date) s[c.date] = c.id; }); return s; }
  /** 教練課依日期新到舊 */
  function coachSorted(d) { return (d.coach || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0); }); }
  /** 正在記的那一堂教練課草稿（存在這個分頁，去加動作再回來都還在）；傳入就是存、不傳就是讀、傳 null 清掉 */
  function coachDraft(v) {
    if (arguments.length) { if (v === null) sessionStorage.removeItem("wt-coach-draft"); else sessionStorage.setItem("wt-coach-draft", JSON.stringify(v)); return v; }
    try { return JSON.parse(sessionStorage.getItem("wt-coach-draft") || "null") || { date: "", memo: "", entries: [] }; } catch (e) { return { date: "", memo: "", entries: [] }; }
  }
  /** 這週的星期一（一週從星期一開始） */
  function mondayOf(key) { var dt = dateOf(key); dt.setDate(dt.getDate() - (dt.getDay() + 6) % 7); return keyOf(dt); }
  function addDays(key, n) { var dt = dateOf(key); dt.setDate(dt.getDate() + n); return keyOf(dt); }
  /** 這週的菜單建議（不是這週的就當作還沒排）：{ start, trainDays:[0..6，0＝星期一], days:[7 個 {title, items}] } */
  function weekPlan(d) { var w = d.week; return w && w.days && w.start === mondayOf(trainingDay(d)) ? w : null; }
  /** 今天建議：只認今天那一天的；傳入 list 就是改（要自己 save） */
  function todaySuggest(d, list) {
    var day = trainingDay(d);
    if (arguments.length > 1) { var fw = !!(d.suggest && d.suggest.day === day && d.suggest.fromWeek); d.suggest = { day: day, items: list, fromWeek: fw }; return list; }
    return d.suggest && d.suggest.day === day ? d.suggest.items : null;
  }

  // ---- 換頁 ----
  var PAGES = {
    "A1.1": "today.html", "A1.2": "record.html", "A2.1": "history.html", "A2.2": "day.html", "A3.1": "exercises.html", "A4.1": "backup.html",
    "B1.1": "coach.html", "B1.2": "coach-record.html", "B1.3": "coach-detail.html", "C1.1": "week.html", "C1.2": "week-day.html",
  };
  var TABS = { "今天": "today.html", "教練課": "coach.html", "菜單建議": "week.html", "歷史": "history.html" };
  function go(file, params) {
    var q = params ? Object.keys(params).filter(function (k) { return params[k] != null && params[k] !== ""; }).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&") : "";
    location.href = file + (q ? "?" + q : "");
  }
  /** 返回：同一個 App 裡進來的就回上一頁，否則回指定頁 */
  function back(fallback) {
    if (document.referrer && document.referrer.indexOf(location.origin) === 0 && history.length > 1) history.back();
    else go(fallback || "today.html");
  }
  function param(name) { return new URLSearchParams(location.search).get(name); }
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-go]");
    if (g && PAGES[g.getAttribute("data-go")]) { go(PAGES[g.getAttribute("data-go")]); return; }
    var t = e.target.closest(".tabbar__item");
    if (t && t.getAttribute("aria-current") !== "page") {
      var label = (t.querySelector(".tabbar__label") || {}).textContent;
      if (TABS[label]) go(TABS[label]);
    }
  });

  // ---- 輕提示（可附「復原」）；要跨頁顯示時用 flash，下一頁打開時才跳 ----
  var toastTimer = null;
  function toast(text, action) {
    var scr = document.querySelector(".scr") || document.body;
    var old = scr.querySelector(".toast"); if (old) old.remove();
    var el = document.createElement("div");
    el.className = "toast" + (action ? " toast--action" : "") + (document.querySelector(".scr__foot:not([hidden])") ? "" : " toast--low");
    el.setAttribute("role", "status");
    el.innerHTML = '<span class="toast__text">' + esc(text) + "</span>" + (action ? '<button type="button" class="toast__action">' + esc(action.label) + "</button>" : "");
    if (action) el.querySelector(".toast__action").addEventListener("click", function () { el.remove(); action.onClick(); });
    scr.appendChild(el);
    // 放在置底按鈕區（＋底部分頁）上方 12，不管置底區有幾顆按鈕都不會蓋到
    var below = 0;
    [".scr__foot", ".tabbar"].forEach(function (s) { var n = scr.querySelector(s); if (n && !n.hidden) below += n.offsetHeight; });
    if (below) el.style.bottom = below + 12 + "px";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.remove(); }, action ? 5000 : 2500);
  }
  function flash(msg) { try { sessionStorage.setItem("wt-flash", JSON.stringify(msg)); } catch (e) {} }
  function takeFlash() {
    try { var m = JSON.parse(sessionStorage.getItem("wt-flash") || "null"); sessionStorage.removeItem("wt-flash"); return m; } catch (e) { return null; }
  }
  /** 顯示上一頁留下的輕提示；刪除的附「復原」，按了把那一筆放回原位再重畫 */
  function showFlash(rerender) {
    var msg = takeFlash();
    if (!msg) return;
    toast(msg.text, msg.undo ? { label: "復原", onClick: function () {
      var d = load(); var list = d.log[msg.undo.day] = d.log[msg.undo.day] || [];
      list.splice(msg.undo.idx, 0, msg.undo.entry);
      if (save(d)) { if (rerender) rerender(); toast("已復原"); }
    } } : null);
  }

  // ---- 面板與對話框 ----
  function openSheet(el) { el.hidden = false; requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("is-open"); }); }); }
  function closeSheet(el) { el.classList.remove("is-open"); setTimeout(function () { el.hidden = true; }, 240); }

  // ---- 選日期：自己畫的月曆面板，一律從星期一開始（手機內建的日期選擇會照系統語系，Android、iOS 常從星期日開始） ----
  function pickDate(opt) {   // opt: { title, value: "YYYY-MM-DD", max: "YYYY-MM-DD", onPick(key) }
    var scr = document.querySelector(".scr") || document.body;
    var layer = document.createElement("div");
    layer.className = "sheet-layer"; layer.hidden = true;
    var sel = opt.value || "", today = keyOf(new Date());
    var base = dateOf(sel || opt.max || today), view = new Date(base.getFullYear(), base.getMonth(), 1);
    function grid() {
      var y = view.getFullYear(), m = view.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      var nextOff = opt.max && keyOf(new Date(y, m + 1, 1)) > opt.max;
      var h = '<div class="month-cal date-pick"><div class="month-cal__head">' +
        '<button type="button" class="icon-btn" data-nav="-1" aria-label="上個月"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></button>' +
        '<p class="month-cal__title">' + y + " 年 " + (m + 1) + " 月</p>" +
        '<button type="button" class="icon-btn" data-nav="1" aria-label="下個月"' + (nextOff ? " disabled" : "") + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg></button></div>' +
        '<div class="month-cal__grid">' + ["一", "二", "三", "四", "五", "六", "日"].map(function (w) { return '<span class="month-cal__dow">' + w + "</span>"; }).join("");
      for (var i = 0; i < lead; i += 1) h += "<span></span>";
      for (var dd = 1; dd <= days; dd += 1) {
        var k = keyOf(new Date(y, m, dd)), off = opt.max && k > opt.max;
        h += '<button type="button" class="month-cal__day' + (k === sel ? " is-selected" : "") + (k === today ? " is-today" : "") + '" data-day="' + k + '"' +
          (off ? " disabled" : "") + ' aria-pressed="' + (k === sel) + '" aria-label="' + (m + 1) + " 月 " + dd + " 日（" + DOW[new Date(y, m, dd).getDay()] + "）" + (k === today ? "，今天" : "") + '">' + dd + "</button>";
      }
      return h + "</div></div>";
    }
    function render() { layer.querySelector(".sheet__body").innerHTML = grid(); }
    layer.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(opt.title || "選擇日期") + '"><div class="sheet__grab" aria-hidden="true"></div>' +
      '<div class="sheet__head"><p class="sheet__title">' + esc(opt.title || "選擇日期") + '</p><button type="button" class="icon-btn sheet__close" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>' +
      '<div class="sheet__body"></div></div>';
    scr.appendChild(layer); render();
    function close() { closeSheet(layer); setTimeout(function () { layer.remove(); }, 300); }
    layer.addEventListener("click", function (e) {
      var t;
      if (e.target === layer || e.target.closest(".sheet__close")) close();
      else if ((t = e.target.closest("[data-nav]"))) { view = new Date(view.getFullYear(), view.getMonth() + Number(t.getAttribute("data-nav")), 1); render(); }
      else if ((t = e.target.closest("[data-day]")) && !t.disabled) { opt.onPick(t.getAttribute("data-day")); close(); }
    });
    openSheet(layer);
  }

  // ---- 欄位錯誤 ----
  function setFieldError(input, msg) {
    var f = input.closest(".field"); if (!f) return;
    var er = f.querySelector(".field__error");
    f.classList.toggle("is-error", !!msg);
    if (er) { if (msg) er.textContent = msg; er.hidden = !msg; }
    if (input.setAttribute) input.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  /** 全形數字、全形小數點轉半形，去掉前後空白 */
  function half(v) { return String(v || "").replace(/[０-９．]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).trim(); }

  // ---- 加到主畫面（PWA）：離線、更新提示、離線提示、第一次的安裝說明 ----
  function topNotice(id, html) {
    var n = document.getElementById(id);
    if (n) return n;
    var body = document.querySelector(".scr__body"); if (!body) return null;
    n = document.createElement("p"); n.className = "notice"; n.id = id; n.hidden = true; n.innerHTML = html;
    body.insertBefore(n, body.firstChild);
    return n;
  }
  function initPWA() {
    // 目前離線（任一頁上方）
    var off = topNotice("offline", "目前沒有網路。紀錄照常存在手機裡；要交給 Claude 排菜單得等有網路。");
    function net() { if (off) off.hidden = navigator.onLine; }
    window.addEventListener("online", net); window.addEventListener("offline", net); net();

    // 離線用的 service worker（只有 https 或 localhost 才能用；區網 http 試用時會略過）
    if ("serviceWorker" in navigator && window.isSecureContext) {
      var wantReload = false;   // 只有按了「更新」才重新整理；第一次安裝接手時不用
      navigator.serviceWorker.addEventListener("controllerchange", function () { if (wantReload) { wantReload = false; location.reload(); } });
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        function offer(w) {
          if (!w || !navigator.serviceWorker.controller) return;   // 第一次安裝不用問
          var up = topNotice("update", '有新版本了。<button type="button" class="text-btn">更新</button>');
          if (!up) return;
          up.hidden = false;
          up.querySelector(".text-btn").onclick = function () { wantReload = true; w.postMessage("skipWaiting"); };
        }
        if (reg.waiting) offer(reg.waiting);
        reg.addEventListener("updatefound", function () {
          var w = reg.installing;
          w.addEventListener("statechange", function () { if (w.state === "installed") offer(w); });
        });
        document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () {});
    }

    // 請瀏覽器不要自動清掉紀錄（手機空間不足時）
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

    // 第一次用 iPhone 的瀏覽器打開：說明怎麼加到主畫面（只出現一次）
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    var standalone = navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    var seen = false; try { seen = !!localStorage.getItem("wt-install-seen"); } catch (e) {}
    if (ios && !standalone && !seen) showInstall();
  }
  function showInstall() {
    var scr = document.querySelector(".scr"); if (!scr || document.getElementById("sheet-install")) return;
    var layer = document.createElement("div");
    layer.className = "sheet-layer"; layer.id = "sheet-install"; layer.hidden = true;
    layer.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-install-title"><div class="sheet__grab" aria-hidden="true"></div>' +
      '<div class="sheet__head"><p class="sheet__title" id="sheet-install-title">把 App 加到主畫面</p><button type="button" class="icon-btn sheet__close" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>' +
      '<div class="sheet__body"><div class="stack"><p>加到主畫面後，像一般 App 一樣一點就開，沒有網路也能記錄。</p><ol class="stack">' +
      "<li>點瀏覽器下方的「分享」</li><li>選「加入主畫面」</li><li>按「加入」，主畫面就會出現「運動紀錄」</li></ol></div></div>" +
      '<div class="sheet__foot"><button type="button" class="btn btn--primary btn--block">我知道了</button></div></div>';
    scr.appendChild(layer);
    function done() { try { localStorage.setItem("wt-install-seen", "1"); } catch (e) {} closeSheet(layer); }
    layer.addEventListener("click", function (e) {
      if (e.target === layer || e.target.closest(".sheet__close") || e.target.closest(".sheet__foot .btn")) done();
    });
    openSheet(layer);
  }
  if (!/shared-states\.html$/.test(location.pathname)) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPWA); else initPWA();
  }

  window.WT = {
    PARTS: PARTS, load: load, save: save, findExercise: findExercise, isCardio: isCardio, isTimedPart: isTimedPart, byStroke: byStroke,
    keyOf: keyOf, dateOf: dateOf, trainingDay: trainingDay, labelLong: labelLong, labelShort: labelShort, labelYMD: labelYMD,
    esc: esc, entryText: entryText, groupDay: groupDay, totalText: totalText, groupsHTML: groupsHTML, daySummary: daySummary, coachDays: coachDays, coachSorted: coachSorted, coachDraft: coachDraft, todaySuggest: todaySuggest, mondayOf: mondayOf, addDays: addDays, weekPlan: weekPlan, DOW: DOW,
    go: go, back: back, param: param, toast: toast, flash: flash, takeFlash: takeFlash, showFlash: showFlash,
    openSheet: openSheet, closeSheet: closeSheet, pickDate: pickDate, setFieldError: setFieldError, half: half,
  };
})();
