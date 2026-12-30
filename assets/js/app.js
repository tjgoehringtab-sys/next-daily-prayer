/*
  NEXT Daily Prayer — page logic
  Reads content/config.js, content/devotionals.js and content/messages.js.
  You should not need to edit this file to change dates, links, or devotionals.

  Links
    #2026-10-14                 a specific day (permanent link)
    ?date=2026-10-14            same, for links made by other tools
    #preview-2026-10-20         review the site as it will look on that date
    #preview-2026-10-20~2026-10-14   …and open a day while previewing
*/
(function () {
  "use strict";

  var CFG = window.NEXT_CONFIG || {};
  var MSG = window.NEXT_MESSAGES || {};
  var TZ = CFG.timeZone || "America/New_York";
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var DAY_MS = 86400000;

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };

  /* ---------------- Dates ----------------
     Dates are handled as "YYYY-MM-DD" strings for the campaign's time zone,
     so every visitor sees the same devotional on the same date. */

  function isValidDate(s) {
    var m = DATE_RE.exec(s || "");
    if (!m) return false;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function toEpochDay(s) {
    var m = DATE_RE.exec(s);
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS);
  }
  function fromEpochDay(n) {
    return new Date(n * DAY_MS).toISOString().slice(0, 10);
  }
  function addDays(s, n) { return fromEpochDay(toEpochDay(s) + n); }
  function daysBetween(a, b) { return toEpochDay(b) - toEpochDay(a); }

  function zonedParts(now) {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).formatToParts(now || new Date());
    var o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    return o;
  }
  function realToday() {
    var o = zonedParts(new Date());
    return o.year + "-" + o.month + "-" + o.day;
  }
  function msUntilMidnight() {
    var o = zonedParts(new Date());
    var elapsed = ((+o.hour % 24) * 3600 + (+o.minute) * 60 + (+o.second)) * 1000;
    return Math.max(1000, DAY_MS - elapsed + 1500);
  }
  function formatDate(s, opts) {
    var m = DATE_RE.exec(s);
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    var o = Object.assign({ timeZone: "UTC" }, opts || { weekday: "long", month: "long", day: "numeric" });
    return new Intl.DateTimeFormat("en-US", o).format(d);
  }
  var LONG = { weekday: "long", month: "long", day: "numeric" };
  var LONG_Y = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
  var SHORT = { weekday: "short", month: "short", day: "numeric" };

  /* ---------------- Content ---------------- */

  function str(v) { return typeof v === "string" && v.trim().length > 0; }

  // Build a schedule indexed by day number. Missing or incomplete days are
  // replaced by a general prayer so the page never shows a blank card.
  function buildSchedule(list) {
    var byDay = {};
    var max = 0;
    (Array.isArray(list) ? list : []).forEach(function (d, i) {
      var where = "Devotional entry " + (i + 1);
      if (!d || typeof d !== "object" || !Number.isInteger(d.day) || d.day < 1) {
        console.warn("[NEXT] " + where + " needs a whole-number day (1, 2, 3…). Skipped.");
        return;
      }
      var refl = Array.isArray(d.reflection) ? d.reflection.filter(str) : (str(d.reflection) ? [d.reflection] : []);
      var missing = [];
      if (!str(d.theme)) missing.push("theme");
      if (!d.scripture || !str(d.scripture.reference) || !str(d.scripture.text)) missing.push("scripture");
      if (!refl.length) missing.push("reflection");
      if (!str(d.prayer)) missing.push("prayer");
      var practice = str(d.practice) ? d.practice : d.prompt;
      if (!str(practice)) missing.push("practice");
      if (missing.length) {
        console.warn("[NEXT] Day " + d.day + " is missing: " + missing.join(", ") + ". A general prayer is shown instead.");
        return;
      }
      if (byDay[d.day]) console.warn("[NEXT] Day " + d.day + " appears more than once. Using the first one.");
      else byDay[d.day] = {
        day: d.day, theme: d.theme.trim(), series: str(d.series) ? d.series.trim() : "",
        reflection: refl, prayer: d.prayer, practice: practice,
        scripture: {
          reference: d.scripture.reference, text: d.scripture.text,
          reading: str(d.scripture.reading) ? d.scripture.reading : "",
          translation: d.scripture.translation || "NIV", placeholder: !!d.scripture.placeholder
        }
      };
      max = Math.max(max, d.day);
    });
    var out = [];
    for (var n = 1; n <= max; n++) {
      if (!byDay[n]) console.warn("[NEXT] Day " + n + " is missing. A general prayer is shown instead.");
      out.push(byDay[n] || fallbackDay(n));
    }
    return out;
  }

  function fallbackDay(n) {
    return {
      day: n, fallback: true,
      theme: "Praying for NEXT",
      scripture: {
        reference: "Isaiah 54:2", translation: "NIV", placeholder: false,
        text: "Enlarge the place of your tent, stretch your tent curtains wide, do not hold back; lengthen your cords, strengthen your stakes."
      },
      reflection: ["Everything starts with prayer. Take a few quiet minutes today to ask God to show you what he is doing through NEXT and how he wants you to be part of it."],
      prayer: "Father, thank you for your faithfulness to Bedrock Church. Lead us forward together with faith, unity, and expectation. Prepare our hearts, guide our leaders, and use this next step to bring people to you and you to people. In Jesus’ name, amen.",
      practice: "Pray for one person who could be reached through what God is doing at Bedrock."
    };
  }

  var SCHEDULE = buildSchedule(window.NEXT_DEVOTIONALS);
  var START = isValidDate(CFG.campaignStartDate) ? CFG.campaignStartDate : null;
  if (!START) console.warn("[NEXT] campaignStartDate in content/config.js must look like 2026-10-04.");
  var MODE = CFG.afterLastDay === "rest" ? "rest" : "repeat";

  // What should be shown on a given date?
  function resolve(date) {
    // Without a start date or any devotionals, show a general prayer.
    if (!START || !SCHEDULE.length) return { kind: "day", date: date, dev: fallbackDay(null), general: true };
    var idx = daysBetween(START, date);
    var n = SCHEDULE.length;
    if (idx < 0) return { kind: "before", date: date, daysToGo: -idx };
    if (idx >= n && MODE === "rest") return { kind: "after", date: date };
    return { kind: "day", date: date, dev: SCHEDULE[idx % n], round: Math.floor(idx / n) + 1 };
  }

  /* ---------------- Routing ---------------- */

  // Convert ?date=… / ?preview=… links into the #… form used everywhere else.
  (function normaliseQuery() {
    try {
      var params = new URLSearchParams(location.search);
      var d = params.get("date"), p = params.get("preview");
      if (!d && !p) return;
      params.delete("date"); params.delete("preview");
      var hash = p ? "preview-" + p + (d ? "~" + d : "") : d;
      var q = params.toString();
      history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + "#" + hash);
    } catch (e) { /* older browser: hash links still work */ }
  })();

  function readRoute() {
    var h = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    var route = { preview: null, date: null, raw: h };
    if (!h || h === "today" || h === "main" || h === "today-card") return route;
    var m = /^preview-(\d{4}-\d{2}-\d{2})(?:~(\d{4}-\d{2}-\d{2}))?$/.exec(h);
    if (m) {
      if (isValidDate(m[1])) route.preview = m[1];
      if (m[2]) route.date = m[2];
      return route;
    }
    if (DATE_RE.test(h)) { route.date = h; return route; }
    route.ignore = true; // an in-page anchor like #about
    return route;
  }

  var route = readRoute();
  function today() { return route.preview || realToday(); }

  // In preview, the day arrows move the preview date so reviewers can step
  // forward and back through the schedule.
  function stepHash(date) {
    return route.preview ? "#preview-" + date : hashFor(date);
  }
  function stepAttr(date) {
    return route.preview ? 'data-preview="' + date + '"' : 'data-date="' + date + '"';
  }

  function hashFor(date) {
    if (route.preview) return "#preview-" + route.preview + (date ? "~" + date : "");
    return date ? "#" + date : "";
  }
  function siteBase() {
    if (str(CFG.siteUrl)) return CFG.siteUrl.trim().replace(/#.*$/, "");
    return location.origin + location.pathname + location.search;
  }
  function permalink(date) {
    return siteBase() + (date ? "#" + date : "");
  }

  /* ---------------- Rendering helpers ---------------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // NIV prints the divine name LORD in small caps.
  function rich(s) {
    return esc(s).replace(/\bLORD\b/g, '<span class="lord">Lord</span>');
  }
  var CHEVRONS = '<svg class="chev" viewBox="165.93 197.25 22.46 13.28" aria-hidden="true" focusable="false"><path d="M 181.83 203.89 L 175.69 197.75 L 172.5 197.75 L 178.64 203.89 L 172.5 210.03 L 175.69 210.03 Z M 186.30 202.29 L 181.75 197.75 L 178.56 197.75 L 184.70 203.89 L 178.56 210.03 L 181.75 210.03 L 187.89 203.89 Z M 172.57 203.89 L 166.43 197.75 L 169.62 197.75 L 175.76 203.89 L 169.62 210.03 L 166.43 210.03 Z M 172.57 203.89"/></svg>';
  var ARROW_L = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>';
  var ARROW_R = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.6 5.4 10 4l8 8-8 8-1.4-1.4 6.6-6.6z"/></svg>';
  var SHARE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6 7.3 7.3l1.4 1.4L11 6.4V15h2V6.4l2.3 2.3 1.4-1.4zM5 11v8.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V11h-2v8H7v-8z"/></svg>';

  var sheet = $("#today-card");
  var notice = { text: "" };

  function eyebrow(parts) {
    return '<p class="eyebrow">' + CHEVRONS + parts.map(function (p, i) {
      return (i ? '<span class="sep" aria-hidden="true">·</span>' : "") + "<span>" + esc(p) + "</span>";
    }).join("") + "</p>";
  }

  function noticeHtml() {
    var bits = "";
    if (route.preview) {
      bits += '<p class="banner banner--preview">Preview: showing the site as it will look on <strong>' +
        esc(formatDate(route.preview, LONG_Y)) + '</strong>. Use the arrows to step through the days. ' +
        '<a href="' + esc(location.pathname + location.search) + '#" data-nav="exit-preview">Exit preview</a></p>';
    }
    if (notice.text) bits += '<p class="banner" role="status">' + esc(notice.text) + "</p>";
    return bits;
  }

  var LABELS = Object.assign({
    thought: "Today’s Thought", practice: "Put It Into Practice", prayer: "Pray for Bedrock"
  }, MSG.labels || {});

  // Link to the passage on BibleGateway (NIV) so readers can see the context.
  function passageUrl(ref) {
    return "https://www.biblegateway.com/passage/?search=" + encodeURIComponent(ref.replace(/–/g, "-")) + "&version=NIV";
  }

  function scriptureHtml(s, labelId) {
    var placeholder = s.placeholder
      ? '<p class="placeholder-tag">Draft placeholder — not NIV text. Replace with approved wording before launch.</p>' : "";
    var tr = s.placeholder ? "" : ' <abbr title="New International Version">' + esc(s.translation) + "</abbr>";
    return '<section class="block block--scripture" aria-labelledby="' + labelId + '">' +
      '<h3 class="label" id="' + labelId + '">Scripture</h3>' + placeholder +
      '<blockquote class="scripture"><p>' + rich(s.text) + "</p></blockquote>" +
      '<p class="ref"><cite>' + esc(s.reference) + "</cite>" + tr +
      (s.placeholder ? "" : '<a class="ref__read" href="' + esc(passageUrl(s.reading || s.reference)) + '" target="_blank" rel="noopener">' +
        "Read " + esc(s.reading || s.reference) + ' <span aria-hidden="true">›</span><span class="visually-hidden"> (opens BibleGateway)</span></a>') +
      "</p></section>";
  }

  function prayerPointsHtml() {
    var pts = Array.isArray(MSG.prayerPoints) ? MSG.prayerPoints.filter(str) : [];
    if (!pts.length) return "";
    return '<section class="block block--prayer" aria-labelledby="lbl-points">' +
      '<h3 class="label" id="lbl-points">' + esc(MSG.prayerPointsTitle || "Join us in praying") + "</h3>" +
      '<ul class="points">' + pts.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></section>";
  }

  function actionsHtml(view) {
    var isDay = view.kind === "day";
    var viewingToday = view.date === today();
    var shareLabel = isDay ? (viewingToday ? "Share today’s prayer" : "Share this prayer") : "Share this page";
    return '<div class="actions">' +
      '<button type="button" class="btn btn--share" id="share-btn">' + SHARE + "<span>" + shareLabel + "</span></button>" +
      '<div class="share-fallback" id="share-fallback" hidden>' +
      '<label for="share-link">Link to this prayer</label>' +
      '<div class="share-fallback__row"><input id="share-link" type="text" readonly>' +
      '<button type="button" class="btn btn--small" id="copy-btn">Copy</button></div></div>' +
      '<p class="status" id="action-status" role="status" aria-live="polite"></p>' +
      "</div>";
  }

  // Which neighbouring days can be opened from this one?
  function neighbours(date) {
    var prev = addDays(date, -1), next = addDays(date, 1);
    return {
      prev: START && prev >= START && (MODE === "repeat" || daysBetween(START, prev) < SCHEDULE.length) ? prev : null,
      next: (route.preview ? (MODE === "repeat" || daysBetween(START, next) < SCHEDULE.length) : next <= today()) ? next : null
    };
  }

  // Date header with previous/next arrows, so it's easy to go back to a missed day.
  function dateBarHtml(view) {
    var viewingToday = view.date === today();
    var n = view.general ? { prev: null, next: null } : neighbours(view.date);
    function step(date, dir) {
      var icon = dir === "prev" ? ARROW_L : ARROW_R;
      var word = dir === "prev" ? "Previous day" : "Next day";
      if (!date) return '<span class="datebar__step" aria-hidden="true" data-off="true">' + icon + "</span>";
      return '<a class="datebar__step" href="' + stepHash(date) + '" ' + stepAttr(date) + ' aria-label="' +
        esc(word + ": " + formatDate(date, LONG)) + '">' + icon + "</a>";
    }
    return '<div class="datebar">' +
      '<div class="datebar__label">' + eyebrow([viewingToday ? "Today’s prayer" : "Past prayer"]) +
      '<p class="sheet__date"><time datetime="' + view.date + '">' + esc(formatDate(view.date, viewingToday ? LONG : LONG_Y)) + "</time></p></div>" +
      '<nav class="datebar__nav" aria-label="Change day">' + step(n.prev, "prev") + step(n.next, "next") + "</nav></div>";
  }

  function dayNavHtml(view) {
    if (view.kind !== "day" || view.general || !START) return "";
    var n = neighbours(view.date);
    var prev = n.prev, next = n.next, hasPrev = !!prev, hasNext = !!next;
    var back = view.date !== today()
      ? '<a class="daynav__today" href="' + (hashFor(null) || "#today") + '" data-nav="today">Go to today’s prayer</a>' : "";
    return '<nav class="daynav" aria-label="Other days">' +
      (hasPrev ? '<a href="' + stepHash(prev) + '" ' + stepAttr(prev) + '><span aria-hidden="true">‹</span> Previous day</a>' : "<span></span>") +
      back +
      (hasNext ? '<a href="' + stepHash(next) + '" ' + stepAttr(next) + '>Next day <span aria-hidden="true">›</span></a>' : "<span></span>") +
      "</nav>";
  }

  function renderDay(view) {
    var d = view.dev;
    var viewingToday = view.date === today();
    var html = noticeHtml() +
      '<header class="sheet__head">' +
      (viewingToday ? "" : '<a class="to-today" href="' + (hashFor(null) || "#today") + '" data-nav="today"><span aria-hidden="true">‹</span> Back to today’s prayer</a>') +
      dateBarHtml(view) +
      (d.series ? '<p class="series">' + esc(d.series) + "</p>" : "") +
      '<h2 class="theme" id="sheet-title" tabindex="-1">' + esc(d.theme) + "</h2></header>" +
      scriptureHtml(d.scripture, "lbl-scripture") +
      '<section class="block block--reflection" aria-labelledby="lbl-reflection">' +
      '<h3 class="label" id="lbl-reflection">' + esc(LABELS.thought) + "</h3>" +
      d.reflection.map(function (p) { return "<p>" + rich(p) + "</p>"; }).join("") + "</section>" +
      '<section class="block block--prompt" aria-labelledby="lbl-prompt">' +
      '<h3 class="label" id="lbl-prompt">' + CHEVRONS + esc(LABELS.practice) + "</h3>" +
      '<p class="prompt">' + rich(d.practice) + "</p></section>" +
      '<section class="block block--prayer" aria-labelledby="lbl-prayer">' +
      '<h3 class="label" id="lbl-prayer">' + esc(LABELS.prayer) + "</h3><p>" + rich(d.prayer) + "</p></section>" +
      actionsHtml(view) + dayNavHtml(view);
    return html;
  }

  function renderBefore(view) {
    var m = MSG.beforeStart || {};
    var startLabel = START ? formatDate(START, LONG) : "soon";
    var togo = view.daysToGo ? (view.daysToGo === 1 ? "Tomorrow" : view.daysToGo + " days to go") : "Starting soon";
    return noticeHtml() +
      '<header class="sheet__head">' + eyebrow([m.eyebrow || "Starting soon", togo]) +
      '<h2 class="theme theme--long" id="sheet-title" tabindex="-1">' +
      esc((m.title || "We begin praying together on {start}.").replace("{start}", startLabel)) + "</h2></header>" +
      (str(m.text) ? '<section class="block block--reflection"><p>' + esc(m.text) + "</p></section>" : "") +
      scriptureHtml(fallbackDay(1).scripture, "lbl-scripture") +
      prayerPointsHtml() + actionsHtml(view);
  }

  function renderAfter(view) {
    var m = MSG.afterEnd || {};
    return noticeHtml() +
      '<header class="sheet__head">' + eyebrow([m.eyebrow || "Thank you for praying"]) +
      '<p class="sheet__date"><time datetime="' + view.date + '">' + esc(formatDate(view.date, LONG)) + "</time></p>" +
      '<h2 class="theme theme--long" id="sheet-title" tabindex="-1">' + esc(m.title || "Thank you for praying with us.") + "</h2></header>" +
      (str(m.text) ? '<section class="block block--reflection"><p>' + esc(m.text) + "</p></section>" : "") +
      prayerPointsHtml() + actionsHtml(view);
  }

  /* ---------------- Previous prayers ---------------- */

  var archiveExpanded = false;
  var ARCHIVE_PREVIEW = 7;

  function renderArchive(viewDate) {
    var box = $("#archive");
    var list = $("#archive-list");
    if (!box || !list) return;
    var t = today();
    if (!START || t <= START || !SCHEDULE.length) { box.hidden = true; return; }
    var last = addDays(t, -1);
    var first = START;
    if (MODE === "repeat") {
      var earliest = addDays(t, -SCHEDULE.length);
      if (earliest > first) first = earliest;
    } else {
      var end = addDays(START, SCHEDULE.length - 1);
      if (end < last) last = end;
    }
    var dates = [];
    for (var d = last; d >= first; d = addDays(d, -1)) dates.push(d);
    if (!dates.length) { box.hidden = true; return; }
    box.hidden = false;
    var jump = $("#jump-date");
    if (jump) { jump.min = dates[dates.length - 1]; jump.max = t; }
    var shown = archiveExpanded ? dates : dates.slice(0, ARCHIVE_PREVIEW);
    list.innerHTML = shown.map(function (date) {
      var v = resolve(date);
      if (v.kind !== "day") return "";
      var current = date === viewDate ? ' aria-current="page"' : "";
      return '<li><a href="' + hashFor(date) + '" data-date="' + date + '"' + current + ">" +
        '<span class="arc__date"><time datetime="' + date + '">' + esc(formatDate(date, SHORT)) + "</time></span>" +
        '<span class="arc__theme">' + esc(v.dev.theme) + "</span>" +
        '<span class="arc__go" aria-hidden="true">' + ARROW_R + "</span>" +
        "</a></li>";
    }).join("");
    var more = $("#archive-more");
    if (more) {
      more.hidden = dates.length <= ARCHIVE_PREVIEW;
      more.textContent = archiveExpanded ? "Show fewer days" : "Show all " + dates.length + " days";
      more.setAttribute("aria-expanded", String(archiveExpanded));
    }
  }

  /* ---------------- Main render ---------------- */

  var currentView = null;

  function render(opts) {
    opts = opts || {};
    route = readRoute();
    var t = today();
    notice.text = "";
    var target = t;
    if (route.date) {
      if (!isValidDate(route.date)) {
        notice.text = "That link doesn’t match a date, so here is today’s prayer.";
      } else if (route.date > t) {
        notice.text = "The prayer for " + formatDate(route.date, LONG) + " opens that day. Here is today’s prayer.";
      } else if (START && route.date < START) {
        notice.text = "Daily prayer for NEXT began on " + formatDate(START, LONG_Y) + ". Here is today’s prayer.";
      } else {
        target = route.date;
      }
    }
    var view = resolve(target);
    currentView = view;
    var html = view.kind === "day" ? renderDay(view) : view.kind === "before" ? renderBefore(view) : renderAfter(view);
    sheet.innerHTML = html;
    sheet.classList.toggle("is-past", view.kind === "day" && view.date !== t);
    renderArchive(view.date);
    updateTitle(view);
    if (opts.focus) {
      var h = $("#sheet-title");
      var top = sheet.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
      if (h) h.focus({ preventScroll: true });
    }
    if (opts.animate && !reduceMotion) {
      sheet.classList.remove("is-entering");
      void sheet.offsetWidth;
      sheet.classList.add("is-entering");
    }
  }

  function updateTitle(view) {
    var base = "NEXT Daily Prayer";
    if (view.kind === "day" && view.date !== today()) {
      document.title = view.dev.theme + " · " + formatDate(view.date, { month: "short", day: "numeric" }) + " · " + base;
    } else {
      document.title = base + " · Bedrock Church";
    }
  }

  /* ---------------- Actions ---------------- */

  function setStatus(text) {
    var el = $("#action-status");
    if (el) { el.textContent = ""; window.setTimeout(function () { el.textContent = text; }, 30); }
  }

  function shareText(view) {
    if (view.kind === "day") {
      return "“" + view.dev.theme + "” · " + formatDate(view.date, LONG) +
        ". Pray with Bedrock Church for NEXT, our next step toward a permanent home.";
    }
    return "Pray with Bedrock Church for NEXT, our next step toward a permanent home.";
  }

  function showLinkField(url, message) {
    var box = $("#share-fallback"), input = $("#share-link");
    if (!box || !input) return;
    input.value = url;
    box.hidden = false;
    input.focus();
    input.select();
    setStatus(message || "Copy this link to share it.");
  }

  function copyLink(url) {
    var fallback = function () { showLinkField(url, "Copy this link to share it."); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          setStatus("Link copied. Paste it into a text, email, or post.");
        }, fallback);
        return;
      }
    } catch (e) { /* use fallback */ }
    fallback();
  }

  function share() {
    var view = currentView;
    if (!view) return;
    var url = view.kind === "day" ? permalink(view.date) : permalink(null);
    var data = { title: "NEXT Daily Prayer · Bedrock Church", text: shareText(view), url: url };
    if (navigator.share) {
      var ok = true;
      try { if (navigator.canShare && !navigator.canShare(data)) ok = false; } catch (e) { ok = false; }
      if (ok) {
        navigator.share(data).catch(function (err) {
          if (err && err.name === "AbortError") return; // closed the share sheet
          showLinkField(url, "Sharing isn’t available here. Copy this link instead.");
        });
        return;
      }
    }
    copyLink(url);
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest && t.closest("#share-btn")) { share(); return; }
    if (t.closest && t.closest("#copy-btn")) {
      var input = $("#share-link");
      if (input) {
        input.select();
        var done = false;
        try { done = document.execCommand && document.execCommand("copy"); } catch (err) { done = false; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(input.value).then(function () { setStatus("Link copied."); },
            function () { setStatus(done ? "Link copied." : "Press and hold the link to copy it."); });
        } else setStatus(done ? "Link copied." : "Press and hold the link to copy it.");
      }
      return;
    }
    if (t.closest && t.closest("#archive-more")) {
      archiveExpanded = !archiveExpanded;
      renderArchive(currentView && currentView.date);
      return;
    }
    var nav = t.closest && t.closest("a[data-date], a[data-nav], a[data-preview]");
    if (nav && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) {
      e.preventDefault();
      var kind = nav.getAttribute("data-nav");
      var hash;
      if (nav.hasAttribute("data-preview")) hash = "#preview-" + nav.getAttribute("data-preview");
      else if (kind === "exit-preview") hash = "";
      else if (kind === "today") hash = hashFor(null);
      else hash = hashFor(nav.getAttribute("data-date"));
      navigate(hash);
    }
  });

  function navigate(hash) {
    try {
      history.pushState(null, "", location.pathname + location.search + (hash || ""));
      render({ focus: true, animate: true });
    } catch (e) {
      location.hash = hash || "";
    }
  }

  window.addEventListener("hashchange", function () {
    var r = readRoute();
    if (r.ignore) return; // ordinary in-page anchor such as #about
    render({ focus: true, animate: true });
  });
  window.addEventListener("popstate", function () { render({ animate: true }); });

  /* ---------------- Midnight rollover ----------------
     If the page stays open overnight, or the visitor returns to a tab the
     next day, today's prayer updates on its own. */

  var lastToday = today();
  function checkForNewDay() {
    var t = today();
    if (t === lastToday) return;
    lastToday = t;
    render({ animate: true });
  }
  function scheduleMidnight() {
    window.setTimeout(function () { checkForNewDay(); scheduleMidnight(); }, msUntilMidnight());
  }
  scheduleMidnight();
  window.setInterval(checkForNewDay, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkForNewDay(); });
  window.addEventListener("focus", checkForNewDay);
  window.addEventListener("pageshow", checkForNewDay);

  /* ---------------- Jump to a date ---------------- */

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "jump-date") {
      var v = e.target.value;
      if (isValidDate(v)) navigate(v === today() ? hashFor(null) : hashFor(v));
    }
    if (e.target && e.target.id === "preview-date") {
      var p = e.target.value;
      if (isValidDate(p)) navigate("#preview-" + p);
    }
  });

  /* ---------------- Optional sections from config ---------------- */

  function setupOptional() {
    if (CFG.showDraftNotes) document.documentElement.classList.add("show-drafts");

    var giving = CFG.giving || {};
    var give = $("#give");
    if (give && giving.show && str(giving.url)) {
      var link = $("#give-link");
      link.href = giving.url;
      link.textContent = giving.buttonLabel || "Give to NEXT";
      var note = $("#give-note");
      if (note) note.textContent = giving.note || "";
      give.hidden = false;
    }

    var updates = CFG.updates || {};
    var up = $("#updates");
    var items = Array.isArray(updates.items) ? updates.items.filter(function (i) { return i && str(i.title) && str(i.text); }) : [];
    if (up && updates.show && items.length) {
      $("#updates-list").innerHTML = items.map(function (i) {
        var date = isValidDate(i.date) ? '<p class="update__date"><time datetime="' + i.date + '">' + esc(formatDate(i.date, { month: "long", day: "numeric", year: "numeric" })) + "</time></p>" : "";
        return '<li class="update">' + date + "<h3>" + esc(i.title) + "</h3><p>" + esc(i.text) + "</p></li>";
      }).join("");
      up.hidden = false;
    }

    if (str(CFG.churchUrl)) {
      document.querySelectorAll("[data-church-link]").forEach(function (a) {
        a.href = CFG.churchUrl; a.hidden = false;
      });
      var logo = $("#church-logo");
      if (logo) logo.href = CFG.churchUrl;
    }

    var app = CFG.app || {};
    var connect = $("#connect");
    var anyStore = false;
    [["#app-ios", app.appStoreUrl], ["#app-android", app.googlePlayUrl]].forEach(function (pair) {
      var a = $(pair[0]);
      if (!a) return;
      if (app.show && str(pair[1])) { a.href = pair[1]; a.hidden = false; anyStore = true; }
      else a.hidden = true;
    });
    var appName = $("#app-name");
    if (appName && str(app.name)) appName.textContent = app.name;
    var appBlock = $("#app-block");
    if (appBlock) appBlock.hidden = !anyStore;
    if (connect) connect.hidden = !anyStore && !str(CFG.churchUrl);

    var startNote = $("#draft-start");
    if (startNote && START) startNote.textContent = formatDate(START, LONG_Y);
    var previewInput = $("#preview-date");
    if (previewInput && START) previewInput.value = route.preview || START;
  }

  setupOptional();
  render();
  document.documentElement.classList.add("js-ready");
})();
