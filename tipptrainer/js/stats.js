// Module: local database + statistics
// Everything is stored in localStorage (offline, no cloud). The whole DB can
// be exported/imported as JSON. Also draws the WPM / error-rate charts.

const Store = (() => {
  "use strict";

  const KEY = "tipptrainer.db.v1";

  function defaultSettings() {
    return {
      targetWpm: 40,                 // target typing speed
      tolerance: 0.08,               // error-rate tolerance to pass a test
      errorMode: "count",            // "count" (errors count without correction) | "correct"
      blockFaulty: true,             // faulty key must be typed correctly twice
      sound: true,                   // acoustic feedback
      visual: true,                  // visual (red) feedback
      layout: "QWERTZ",
      thresholds: { errRate: 0.05, reactionMs: 500 } // weakness thresholds
    };
  }

  function defaults() {
    return {
      version: 1,
      createdAt: Date.now(),
      settings: defaultSettings(),
      lessons: {},   // id -> { stars, bestWpm, bestErr, done, attempts, lastTs }
      keys: {},      // char -> { n, err, first, timesSum, timesN, sr:{idx,due}, lastTs }
      bigrams: {},   // "ei" -> { n, err }
      sessions: []   // { ts, dur, mode, lessonId, chars, errors, wpm, errRate }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.version === 1) {
          d.settings = Object.assign(defaultSettings(), d.settings || {});
          d.settings.thresholds = Object.assign({ errRate: 0.05, reactionMs: 500 }, d.settings.thresholds || {});
          return d;
        }
      }
    } catch (e) { /* corrupted storage -> start fresh */ }
    return defaults();
  }

  let state = load();
  let lastSave = 0;

  // Throttled save (called on every keystroke, so avoid writing constantly).
  function save(force) {
    const now = Date.now();
    if (!force && now - lastSave < 1000) return;
    lastSave = now;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }

  function db() { return state; }
  function settings() { return state.settings; }

  function updateSettings(patch) {
    Object.assign(state.settings, patch);
    save(true);
  }

  function lessonState(id) {
    if (!state.lessons[id]) {
      state.lessons[id] = { stars: 0, bestWpm: 0, bestErr: 1, done: false, attempts: 0, lastTs: 0 };
    }
    return state.lessons[id];
  }

  // Record the result of a lesson exercise or chapter test.
  function recordLessonResult(id, res) {
    const st = lessonState(id);
    st.attempts++;
    st.lastTs = Date.now();
    if (res.wpm > st.bestWpm) st.bestWpm = res.wpm;
    if (res.errRate < st.bestErr) st.bestErr = res.errRate;
    if (res.mode === "test") {
      const passed = res.errRate <= state.settings.tolerance;
      const stars = starsFor(res.errRate, res.wpm);
      if (passed) {
        st.done = true;
        st.stars = Math.max(st.stars, stars);
      }
      return { passed, stars };
    }
    return { passed: res.errRate <= state.settings.tolerance, stars: starsFor(res.errRate, res.wpm) };
  }

  // Star rating 0..3 from error rate and speed.
  function starsFor(errRate, wpm) {
    const t = state.settings.tolerance;
    const target = state.settings.targetWpm;
    if (errRate <= t * 0.5 && wpm >= target) return 3;
    if (errRate <= t && wpm >= target * 0.6) return 2;
    if (errRate <= t) return 1;
    return 0;
  }

  function isUnlocked(id) {
    if (id === 1) return true;
    return !!(state.lessons[id - 1] && state.lessons[id - 1].done);
  }

  // First unlocked lesson that is not yet done (the recommended one).
  function recommendedLesson() {
    for (const l of LessonData.LESSONS) {
      if (isUnlocked(l.id) && !lessonState(l.id).done) return l.id;
    }
    return LessonData.LESSONS[LessonData.LESSONS.length - 1].id;
  }

  function addSession(s) {
    state.sessions.push(s);
    if (state.sessions.length > 1000) state.sessions = state.sessions.slice(-1000);
    save(true);
  }

  // --- date helpers (German formats are applied in the UI layer) ---

  function dayKey(ts) {
    const d = new Date(ts);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // Consecutive days with at least one session, ending today (or yesterday
  // if today has not been practiced yet).
  function streak(now) {
    now = now || Date.now();
    const days = new Set(state.sessions.map(s => dayKey(s.ts)));
    const d = new Date(now);
    if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
    let count = 0;
    while (days.has(dayKey(d.getTime()))) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }

  // Map "YYYY-MM-DD" -> total seconds practiced, for one month.
  function monthSummary(year, month) {
    const map = {};
    for (const s of state.sessions) {
      const d = new Date(s.ts);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const k = dayKey(s.ts);
        map[k] = (map[k] || 0) + s.dur;
      }
    }
    return map;
  }

  function totals() {
    const n = state.sessions.length;
    const secs = state.sessions.reduce((a, s) => a + s.dur, 0);
    const chars = state.sessions.reduce((a, s) => a + s.chars, 0);
    const errs = state.sessions.reduce((a, s) => a + s.errors, 0);
    const keys = Object.keys(state.keys).length;
    const weak = Object.keys(state.keys).filter(ch => {
      const k = state.keys[ch];
      if (!k || k.n < 5) return false;
      const t = state.settings.thresholds;
      return k.err / k.n > t.errRate || (k.timesN ? k.timesSum / k.timesN : 0) > t.reactionMs;
    }).length;
    // WPM averaged weighted by typed characters
    const wpmAvg = secs > 0 ? (chars / 5) / (secs / 60) : 0;
    const errAvg = chars > 0 ? errs / chars : 0;
    return { sessions: n, seconds: secs, wpmAvg, errAvg, keysTracked: keys, weakKeys: weak };
  }

  function exportJson() {
    return JSON.stringify(state, null, 2);
  }

  function importJson(obj) {
    if (!obj || obj.version !== 1 || typeof obj !== "object") return false;
    if (!obj.settings || !obj.lessons || !obj.keys || !obj.sessions) return false;
    state = obj;
    state.settings = Object.assign(defaultSettings(), obj.settings);
    state.settings.thresholds = Object.assign({ errRate: 0.05, reactionMs: 500 }, obj.settings.thresholds || {});
    save(true);
    return true;
  }

  function reset() {
    state = defaults();
    save(true);
  }

  // --- charts (plain canvas, no libraries) ---

  // Draw a line chart of `points` = [{x label, y value}] into canvas.
  function drawChart(canvas, points, opts) {
    opts = opts || {};
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 220;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    if (!points.length) {
      ctx.fillStyle = "#7a8699";
      ctx.font = "14px sans-serif";
      ctx.fillText("Noch keine Daten – starte eine Übung!", 20, h / 2);
      return;
    }
    const padL = 44, padR = 12, padT = 14, padB = 26;
    const iw = w - padL - padR, ih = h - padT - padB;
    let min = Infinity, max = -Infinity;
    points.forEach(p => { min = Math.min(min, p.y); max = Math.max(max, p.y); });
    if (min === max) { min -= 1; max += 1; }
    const yOf = v => padT + ih - ((v - min) / (max - min)) * ih;
    const xOf = i => padL + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);

    // axes
    ctx.strokeStyle = "#dfe5ee";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ih); ctx.lineTo(padL + iw, padT + ih);
    ctx.stroke();

    // y labels (min / max) in German number format
    ctx.fillStyle = "#7a8699";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(opts.format(max), padL - 6, yOf(max) + 4);
    ctx.fillText(opts.format(min), padL - 6, yOf(min) + 4);
    if (opts.target != null) {
      ctx.strokeStyle = "#f5b301";
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, yOf(opts.target)); ctx.lineTo(padL + iw, yOf(opts.target));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#a05a00";
      ctx.textAlign = "left";
      ctx.fillText("Ziel: " + opts.format(opts.target), padL + 6, yOf(opts.target) - 4);
    }

    // line + points
    ctx.strokeStyle = opts.color || "#2f80ed";
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach((p, i) => { const x = xOf(i), y = yOf(p.y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.fillStyle = opts.color || "#2f80ed";
    points.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(xOf(i), yOf(p.y), 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // x labels (first / middle / last, German short date)
    ctx.fillStyle = "#7a8699";
    ctx.textAlign = "center";
    const idxs = points.length === 1 ? [0] : [0, Math.floor((points.length - 1) / 2), points.length - 1];
    idxs.forEach(i => ctx.fillText(points[i].label, xOf(i), h - 8));
  }

  return {
    db, save, settings, updateSettings,
    lessonState, recordLessonResult, starsFor, isUnlocked, recommendedLesson,
    addSession, dayKey, streak, monthSummary, totals,
    exportJson, importJson, reset, drawChart
  };
})();
