// Module: application / UI
// Screen navigation, lesson flow, live typing engine with keyboard feedback,
// sounds, settings binding, export/import. All UI text is German;
// identifiers and comments are English.

const App = (() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const EXERCISE_ITEMS = 16;  // items per lesson exercise
  const TEST_ITEMS = 28;      // items per chapter test
  const DAILY_ITEMS = 24;     // items per daily task (~10-15 min)
  const WEAK_ITEMS = 20;

  let els = {};
  let run = null;          // active typing run state
  let runKb = null;        // keyboard API of the run view
  let introKb = null;
  let weakKb = null;
  let spans = [];          // char spans of the current text
  let timerId = null;

  // ---------- audio (WebAudio, no files needed) ----------

  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function tone(freq, dur, type, vol, delay) {
    if (!Store.settings().sound || !audioCtx) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.05, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const sfxClick = () => tone(850 + Math.random() * 250, 0.045, "square", 0.04);
  const sfxError = () => tone(150, 0.18, "sawtooth", 0.07);
  const sfxDone  = () => [523, 659, 784].forEach((f, i) => tone(f, 0.14, "sine", 0.07, i * 0.12));

  // ---------- navigation ----------

  function show(name) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    $("screen-" + name).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b =>
      b.classList.toggle("active", b.dataset.screen === name));
    if (name === "home") renderHome();
    if (name === "daily") renderDaily();
    if (name === "weakness") renderWeakness();
    if (name === "stats") renderStats();
    if (name === "settings") renderSettings();
    updateStreakBadge();
  }

  function updateStreakBadge() {
    $("streak-count").textContent = Store.streak();
  }

  // ---------- German formatting helpers ----------

  const fmtInt = n => Math.round(n).toLocaleString("de-DE");
  const fmtPct = x => (x * 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
  const fmtMs = ms => Math.round(ms).toLocaleString("de-DE") + " ms";
  const fmtDur = sec => {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + String(s).padStart(2, "0");
  };
  const fmtDate = ts => new Date(ts).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });

  // ---------- home: lesson list ----------

  function starsHtml(n) {
    let s = "";
    for (let i = 1; i <= 3; i++) s += '<span class="' + (i <= n ? "" : "off") + '">★</span>';
    return s;
  }

  function renderHome() {
    const list = $("lesson-list");
    list.innerHTML = "";
    const rec = Store.recommendedLesson();
    LessonData.LESSONS.forEach(l => {
      const st = Store.lessonState(l.id);
      const unlocked = Store.isUnlocked(l.id);
      const card = document.createElement("div");
      card.className = "lesson-card" + (unlocked ? "" : " locked");
      const badge = (!st.done && unlocked && l.id === rec) ? '<span class="badge">Empfohlen</span>' : "";
      const meta = st.attempts
        ? "Bestes Ergebnis: " + fmtInt(st.bestWpm) + " WPM · Fehlerquote " + fmtPct(st.bestErr)
        : (unlocked ? "Noch nicht abgeschlossen" : "Gesperrt – schließe die vorherige Lektion ab");
      card.innerHTML =
        '<span class="num">Lektion ' + l.id + "</span>" +
        "<h3>" + l.title + "</h3>" +
        '<div class="stars">' + starsHtml(st.stars) + "</div>" +
        '<div class="meta">' + meta + "</div>" + badge +
        '<div><button class="btn small" ' + (unlocked ? "" : "disabled") + ">" +
        (st.done ? "Wiederholen" : "Starten") + "</button></div>";
      if (unlocked) {
        card.querySelector("button").addEventListener("click", () => startLesson(l.id));
      }
      list.appendChild(card);
    });
  }

  // ---------- daily task ----------

  function renderDaily() {
    const rec = Store.recommendedLesson();
    const l = LessonData.lessonById(rec);
    $("daily-lesson").textContent = "Lektion " + rec + " – " + (l ? l.title : "");
    $("daily-due").textContent = SpacedRep.dueKeys().length;
    $("daily-weak").textContent = SpacedRep.weakKeys().length;
  }

  // ---------- weakness screen ----------

  function renderWeakness() {
    const weak = SpacedRep.weakKeys();
    const due = SpacedRep.dueKeys();
    $("weak-summary").textContent =
      "Schwache Tasten: " + weak.length + " · Fällige Wiederholungen: " + due.length +
      " · Getrackte Tasten insgesamt: " + Object.keys(Store.db().keys).length;

    if (!weakKb) weakKb = KeyboardUI.render($("weak-keyboard"));
    weakKb.setHeat(SpacedRep.heatmap());

    const tbody = $("weak-table").querySelector("tbody");
    tbody.innerHTML = "";
    weak.slice(0, 15).forEach(ch => {
      const k = Store.db().keys[ch];
      const tr = document.createElement("tr");
      const conf = SpacedRep.confidence(ch);
      tr.innerHTML =
        "<td><b>" + ch.toUpperCase() + "</b></td>" +
        "<td>" + k.n + "</td>" +
        "<td>" + fmtPct(SpacedRep.errRate(k)) + "</td>" +
        "<td>" + fmtMs(SpacedRep.avgReaction(k)) + "</td>" +
        "<td>" + fmtPct(k.n ? k.first / k.n : 0) + "</td>" +
        "<td>" + (conf == null ? "–" : fmtPct(conf)) + "</td>";
      tbody.appendChild(tr);
    });
    if (!weak.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = '<td colspan="6" class="hint">Noch keine schwachen Tasten erkannt – weiter so!</td>';
      tbody.appendChild(tr);
    }
  }

  // ---------- statistics screen ----------

  function renderStats() {
    const t = Store.totals();
    $("stats-totals").innerHTML =
      stat(fmtInt(t.sessions), "Übungen") +
      stat(fmtDur(t.seconds), "Gesamtzeit") +
      stat(fmtInt(t.wpmAvg), "Ø WPM") +
      stat(fmtPct(t.errAvg), "Ø Fehlerquote") +
      stat(fmtInt(t.keysTracked), "Getrackte Tasten") +
      stat(fmtInt(t.weakKeys), "Schwache Tasten") +
      stat(fmtInt(Store.streak()), "Serie (Tage)");

    const sessions = Store.db().sessions.slice(-30);
    Store.drawChart($("chart-wpm"),
      sessions.map(s => ({ y: s.wpm, label: new Date(s.ts).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) })),
      { color: "#2f80ed", format: v => fmtInt(v), target: Store.settings().targetWpm });
    Store.drawChart($("chart-err"),
      sessions.map(s => ({ y: s.errRate, label: new Date(s.ts).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) })),
      { color: "#d64545", format: v => fmtPct(v), target: Store.settings().tolerance });

    renderCalendar();

    const tbody = $("session-table").querySelector("tbody");
    tbody.innerHTML = "";
    Store.db().sessions.slice(-30).reverse().forEach(s => {
      const tr = document.createElement("tr");
      const modeName = { exercise: "Übung", test: "Lektionstest", daily: "Tagesaufgabe", weak: "Schwächen-Training", review: "Wiederholung" }[s.mode] || s.mode;
      tr.innerHTML =
        "<td>" + fmtDate(s.ts) + "</td>" +
        "<td>" + modeName + "</td>" +
        "<td>" + (s.lessonId ? "Lektion " + s.lessonId : "–") + "</td>" +
        "<td>" + fmtDur(s.dur) + "</td>" +
        "<td>" + fmtInt(s.wpm) + "</td>" +
        "<td>" + fmtPct(s.errRate) + "</td>";
      tbody.appendChild(tr);
    });
  }

  function stat(v, l) {
    return '<div class="stat"><div class="v">' + v + '</div><div class="l">' + l + "</div></div>";
  }

  function renderCalendar() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const summary = Store.monthSummary(y, m);
    const monthName = now.toLocaleDateString("de-DE", { month: "long", year: "numeric" });
    const first = new Date(y, m, 1);
    let startDow = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const todayKey = Store.dayKey(now.getTime());

    let html = '<div class="cal-head"><strong>' + monthName + "</strong></div>";
    html += '<div class="cal-grid">';
    ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].forEach(d => html += '<div class="dow">' + d + "</div>");
    for (let i = 0; i < startDow; i++) html += '<div class="day empty"></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const key = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      const practiced = !!summary[key];
      html += '<div class="day' + (practiced ? " practiced" : "") + (key === todayKey ? " today" : "") + '">' +
        d + (practiced ? '<span class="dot"></span>' : "") + "</div>";
    }
    html += "</div>";
    $("calendar").innerHTML = html;
  }

  // ---------- settings ----------

  function renderSettings() {
    const s = Store.settings();
    $("set-targetWpm").value = s.targetWpm;
    $("set-tolerance").value = Math.round(s.tolerance * 100);
    $("set-errorMode").value = s.errorMode;
    $("set-blockFaulty").checked = s.blockFaulty;
    $("set-sound").checked = s.sound;
    $("set-visual").checked = s.visual;
    $("set-layout").value = s.layout;
    $("set-thrErr").value = Math.round(s.thresholds.errRate * 100);
    $("set-thrMs").value = s.thresholds.reactionMs;
  }

  function bindSettings() {
    const num = (id, fn) => $(id).addEventListener("change", e => {
      const v = parseFloat(e.target.value);
      if (isFinite(v)) fn(v);
      Store.save(true);
      renderSettings();
    });
    num("set-targetWpm", v => Store.updateSettings({ targetWpm: v }));
    num("set-tolerance", v => Store.updateSettings({ tolerance: v / 100 }));
    num("set-thrErr", v => Store.updateSettings({ thresholds: Object.assign({}, Store.settings().thresholds, { errRate: v / 100 }) }));
    num("set-thrMs", v => Store.updateSettings({ thresholds: Object.assign({}, Store.settings().thresholds, { reactionMs: v }) }));
    $("set-errorMode").addEventListener("change", e => Store.updateSettings({ errorMode: e.target.value }));
    $("set-blockFaulty").addEventListener("change", e => Store.updateSettings({ blockFaulty: e.target.checked }));
    $("set-sound").addEventListener("change", e => Store.updateSettings({ sound: e.target.checked }));
    $("set-visual").addEventListener("change", e => Store.updateSettings({ visual: e.target.checked }));
    $("set-layout").addEventListener("change", e => Store.updateSettings({ layout: e.target.value }));

    $("btn-export").addEventListener("click", () => {
      const blob = new Blob([Store.exportJson()], { type: "application/json" });
      const a = document.createElement("a");
      const day = new Date().toLocaleDateString("de-DE").replace(/\./g, "-");
      a.href = URL.createObjectURL(blob);
      a.download = "tipptrainer-export-" + day + ".json";
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $("btn-import").addEventListener("click", () => $("import-file").click());
    $("import-file").addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const ok = Store.importJson(JSON.parse(reader.result));
          alert(ok ? "Import erfolgreich. Fortschritt wurde übernommen." : "Import fehlgeschlagen: keine gültige TippTrainer-JSON-Datei.");
        } catch (err) {
          alert("Import fehlgeschlagen: Datei ist kein gültiges JSON.");
        }
        e.target.value = "";
        renderHome(); renderDaily(); renderWeakness(); renderStats(); renderSettings(); updateStreakBadge();
      };
      reader.readAsText(f);
    });
    $("btn-reset").addEventListener("click", () => {
      if (confirm("Wirklich den gesamten Fortschritt löschen? Dieser Schritt kann nicht rückgängig gemacht werden.")) {
        Store.reset();
        renderHome(); renderDaily(); renderWeakness(); renderStats(); renderSettings(); updateStreakBadge();
      }
    });
  }

  // ---------- lesson flow ----------

  let currentLessonId = null;

  function startLesson(id) {
    currentLessonId = id;
    const l = LessonData.lessonById(id);
    show("lesson");
    document.querySelectorAll(".lesson-view").forEach(v => v.classList.add("hidden"));
    $("lesson-intro").classList.remove("hidden");
    $("intro-title").textContent = "Lektion " + l.id + ": " + l.title;
    $("intro-text").textContent = l.intro;
    $("intro-keys").textContent = "Neue Tasten: " + (l.newKeys.length ? l.newKeys.map(k => k.toUpperCase()).join("  ") : "alle (Abschlusstest)");
    if (!introKb) introKb = KeyboardUI.render($("intro-keyboard"));
    introKb.clear();
    introKb.markNew(l.newKeys);
  }

  // Build the item list for a run mode.
  function itemsForMode(mode, lessonId) {
    if (mode === "exercise") return LessonData.buildItems(lessonId, EXERCISE_ITEMS);
    if (mode === "test") return LessonData.buildItems(lessonId, TEST_ITEMS);
    if (mode === "daily") {
      const rec = Store.recommendedLesson();
      return LessonData.buildItems(rec, 8)
        .concat(SpacedRep.reviewItems(8))
        .concat(SpacedRep.weakItems(8));
    }
    if (mode === "weak") return SpacedRep.weakItems(WEAK_ITEMS);
    if (mode === "review") return SpacedRep.reviewItems(WEAK_ITEMS);
    return LessonData.buildItems(lessonId, EXERCISE_ITEMS);
  }

  const MODE_NAMES = {
    exercise: "Übung", test: "Lektionstest", daily: "Tagesaufgabe",
    weak: "Schwächen-Training", review: "Wiederholung"
  };

  let lastMode = "exercise";

  function startRun(mode, lessonId) {
    lastMode = mode;
    const items = itemsForMode(mode, lessonId);
    const text = items.join(" ");
    run = {
      active: true,
      mode: mode,
      lessonId: lessonId || null,
      text: text,
      pos: 0,
      errors: 0,
      keystrokes: 0,
      correctChars: 0,
      prevExpected: null,
      block: null,
      startTs: Date.now(),
      lastTs: Date.now()
    };
    document.querySelectorAll(".lesson-view").forEach(v => v.classList.add("hidden"));
    $("lesson-run").classList.remove("hidden");
    const l = lessonId ? LessonData.lessonById(lessonId) : null;
    $("run-title").textContent = (MODE_NAMES[mode] || mode) + (l ? " – Lektion " + l.id : "");

    // render text as spans
    const box = $("type-text");
    box.innerHTML = "";
    spans = Array.from(text).map(c => {
      const s = document.createElement("span");
      s.className = "ch";
      s.textContent = c === " " ? " " : c;
      box.appendChild(s);
      return s;
    });
    if (spans[0]) spans[0].classList.add("cur");

    if (!runKb) runKb = KeyboardUI.render($("run-keyboard"));
    runKb.clear();
    updateNextKey();
    updateHud();

    clearInterval(timerId);
    timerId = setInterval(updateHud, 1000);
    box.scrollTop = 0;
  }

  function updateNextKey() {
    if (!run) return;
    const ch = run.pos < run.text.length ? run.text[run.pos] : null;
    runKb.setNext(ch);
    if (ch) {
      const f = KeyboardUI.fingerOf(ch);
      $("finger-hint").innerHTML = "Nächste Taste: <b>" + (ch === " " ? "Leertaste" : ch.toUpperCase()) + "</b>" +
        (f ? " – " + KeyboardUI.FINGER_NAMES[f] : "");
    } else {
      $("finger-hint").textContent = "";
    }
  }

  function updateHud() {
    if (!run) return;
    const el = (Date.now() - run.startTs) / 1000;
    const wpm = el > 0 ? (run.correctChars / 5) / (el / 60) : 0;
    $("run-time").textContent = fmtDur(el);
    $("run-wpm").textContent = fmtInt(wpm);
    $("run-err").textContent = run.errors;
    $("run-errpct").textContent = fmtPct(run.keystrokes ? run.errors / run.keystrokes : 0);
    $("run-progress").style.width = (run.text.length ? (run.pos / run.text.length) * 100 : 0) + "%";
  }

  function markSpan(i, cls) {
    if (spans[i]) {
      spans[i].classList.remove("cur", "ok", "bad", "block");
      spans[i].classList.add(cls);
    }
  }

  function scrollToCurrent() {
    const box = $("type-text");
    const s = spans[run.pos];
    if (!s) return;
    // .type-text is position:relative, so offsetTop is relative to the box
    const top = s.offsetTop;
    const bottom = top + s.offsetHeight;
    if (bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = bottom - box.clientHeight + 8;
    } else if (top < box.scrollTop) {
      box.scrollTop = top - 8;
    }
  }

  // Advance after a correct keypress: stats, sound, UI.
  function acceptCorrect(expected, reactionMs) {
    markSpan(run.pos, "ok");
    SpacedRep.record(expected, true, reactionMs, run.prevExpected, null);
    run.prevExpected = expected;
    run.correctChars++;
    run.pos++;
    sfxClick();
    runKb.flash(expected, true);
    if (run.pos < spans.length) spans[run.pos].classList.add("cur");
    updateNextKey();
    scrollToCurrent();
    updateHud();
    if (run.pos >= run.text.length) finishRun();
  }

  function handleKey(ch) {
    if (!run || !run.active) return;
    const now = Date.now();
    const reaction = now - run.lastTs;
    run.lastTs = now;
    run.keystrokes++;
    const expected = run.text[run.pos];
    if (expected === undefined) return;

    // Blocked faulty key: must be typed correctly twice in a row.
    if (run.block) {
      if (ch === run.block.ch) {
        run.block.got++;
        if (run.block.got >= run.block.need) {
          const exp = run.block.ch;
          run.block = null;
          acceptCorrect(exp, reaction);
        } else {
          sfxClick();
          runKb.flash(ch, true);
        }
      } else {
        run.errors++;
        const errType = SpacedRep.classifyError(run.block.ch, ch, run.text[run.pos + 1]);
        SpacedRep.record(run.block.ch, false, reaction, run.prevExpected, errType);
        run.block.got = 0;
        sfxError();
        runKb.flash(ch, false);
        if (Store.settings().visual) markSpan(run.pos, "block");
        updateHud();
      }
      return;
    }

    if (ch === expected) {
      acceptCorrect(expected, reaction);
      return;
    }

    // wrong key
    run.errors++;
    const errType = SpacedRep.classifyError(expected, ch, run.text[run.pos + 1]);
    SpacedRep.record(expected, false, reaction, run.prevExpected, errType);
    sfxError();
    runKb.flash(ch, false);
    const s = Store.settings();
    if (s.visual) markSpan(run.pos, "bad");

    if (s.blockFaulty) {
      // block the key: type it correctly twice to continue
      run.block = { ch: expected, need: 2, got: 0 };
      if (s.visual) { markSpan(run.pos, "block"); spans[run.pos].classList.add("cur"); }
    } else if (s.errorMode === "correct") {
      // stay on the char until it is typed correctly (error already counted)
      if (s.visual) spans[run.pos].classList.add("cur");
    } else {
      // count mode: error counted, move on
      run.prevExpected = expected;
      run.pos++;
      if (run.pos < spans.length) spans[run.pos].classList.add("cur");
      updateNextKey();
      scrollToCurrent();
      if (run.pos >= run.text.length) finishRun();
    }
    updateHud();
  }

  function finishRun() {
    run.active = false;
    clearInterval(timerId);
    const dur = Math.max(1, (Date.now() - run.startTs) / 1000);
    const wpm = (run.correctChars / 5) / (dur / 60);
    const errRate = run.keystrokes ? run.errors / run.keystrokes : 0;
    const res = { mode: run.mode, lessonId: run.lessonId, dur: dur, chars: run.correctChars, errors: run.errors, wpm: wpm, errRate: errRate };
    Store.addSession({ ts: Date.now(), dur: Math.round(dur), mode: run.mode, lessonId: run.lessonId, chars: run.correctChars, errors: run.errors, wpm: Math.round(wpm * 10) / 10, errRate: Math.round(errRate * 1000) / 1000 });

    let result = null;
    if (run.lessonId && (run.mode === "exercise" || run.mode === "test")) {
      result = Store.recordLessonResult(run.lessonId, res);
    }
    Store.save(true);
    sfxDone();
    showResult(res, result);
  }

  function showResult(res, result) {
    document.querySelectorAll(".lesson-view").forEach(v => v.classList.add("hidden"));
    $("lesson-result").classList.remove("hidden");
    const s = Store.settings();
    const passed = res.errRate <= s.tolerance;
    const stars = result ? result.stars : Store.starsFor(res.errRate, res.wpm);

    let title;
    if (res.mode === "test") title = result && result.passed ? "Test bestanden!" : "Test nicht bestanden – Grenze: " + fmtPct(s.tolerance);
    else if (res.mode === "exercise") title = "Übung beendet";
    else title = (MODE_NAMES[res.mode] || res.mode) + " beendet";
    $("result-title").textContent = title;
    $("result-stars").innerHTML = starsHtml(stars);

    $("result-stats").innerHTML =
      '<div class="stat"><div class="v">' + fmtDur(res.dur) + '</div><div class="l">Dauer</div></div>' +
      '<div class="stat"><div class="v">' + fmtInt(res.wpm) + '</div><div class="l">WPM (Ziel: ' + fmtInt(s.targetWpm) + ")</div></div>" +
      '<div class="stat"><div class="v">' + res.errors + '</div><div class="l">Fehler</div></div>' +
      '<div class="stat"><div class="v">' + fmtPct(res.errRate) + '</div><div class="l">Fehlerquote (Toleranz: ' + fmtPct(s.tolerance) + ")</div></div>";

    const isLesson = res.mode === "exercise" || res.mode === "test";
    const nextId = res.lessonId ? res.lessonId + 1 : null;
    const hasNext = nextId && LessonData.lessonById(nextId);
    $("btn-start-test").style.display = res.mode === "exercise" ? "" : "none";
    $("btn-retry").style.display = isLesson ? "" : "none";
    $("btn-next-lesson").style.display = isLesson && result && result.passed && hasNext ? "" : "none";
    $("btn-result-home").textContent = isLesson ? "Zur Übersicht" : "Zurück";
  }

  // ---------- global input ----------

  function onKeyDown(e) {
    if (!run || !run.active) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let ch = null;
    if (e.key === " ") ch = " ";
    else if (e.key && e.key.length === 1) ch = e.key;
    if (ch === null) return;
    e.preventDefault();
    ensureAudio();
    handleKey(ch);
  }

  // ---------- init ----------

  function init() {
    ["streak-count","lesson-list","daily-lesson","daily-due","daily-weak","btn-start-daily",
     "weak-keyboard","weak-summary","btn-start-weak","btn-start-review","weak-table",
     "stats-totals","chart-wpm","chart-err","calendar","session-table",
     "set-targetWpm","set-tolerance","set-errorMode","set-blockFaulty","set-sound","set-visual","set-layout",
     "set-thrErr","set-thrMs","btn-export","btn-import","import-file","btn-reset",
     "lesson-intro","intro-title","intro-text","intro-keyboard","intro-keys","btn-start-exercise","btn-intro-back",
     "lesson-run","run-title","run-time","run-wpm","run-err","run-errpct","run-progress","btn-abort",
     "type-text","run-keyboard","finger-hint",
     "lesson-result","result-title","result-stars","result-stats","btn-start-test","btn-retry","btn-next-lesson","btn-result-home"
    ].forEach(id => { els[id] = $(id); });

    document.querySelectorAll(".nav-btn").forEach(b =>
      b.addEventListener("click", () => show(b.dataset.screen)));

    els["btn-start-daily"].addEventListener("click", () => { ensureAudio(); startRun("daily", Store.recommendedLesson()); });
    els["btn-start-weak"].addEventListener("click", () => { ensureAudio(); startRun("weak", null); });
    els["btn-start-review"].addEventListener("click", () => { ensureAudio(); startRun("review", null); });

    els["btn-start-exercise"].addEventListener("click", () => { ensureAudio(); startRun("exercise", currentLessonId); });
    els["btn-intro-back"].addEventListener("click", () => show("home"));
    els["btn-abort"].addEventListener("click", () => { run = null; clearInterval(timerId); show("home"); });
    els["btn-start-test"].addEventListener("click", () => { ensureAudio(); startRun("test", currentLessonId); });
    els["btn-retry"].addEventListener("click", () => startRun(lastMode, currentLessonId));
    els["btn-next-lesson"].addEventListener("click", () => startLesson(currentLessonId + 1));
    els["btn-result-home"].addEventListener("click", () => show("home"));

    document.addEventListener("keydown", onKeyDown);
    // WebAudio requires a user gesture before the first sound.
    document.addEventListener("pointerdown", ensureAudio, { once: true });

    // Always persist progress when the tab is closed or hidden,
    // so no keystroke stats are lost even between throttled saves.
    window.addEventListener("pagehide", () => Store.save(true));
    document.addEventListener("visibilitychange", () => { if (document.hidden) Store.save(true); });

    bindSettings();
    renderHome();
    updateStreakBadge();
  }

  document.addEventListener("DOMContentLoaded", init);

  return { show, startLesson, startRun };
})();
