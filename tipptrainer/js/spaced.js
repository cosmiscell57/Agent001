// Module: weakness detection + spaced repetition (Anki-style)
// Tracks per-key stats, bigrams and error types, grows/shrinks review
// intervals per key, and generates review / weakness-training exercises.

const SpacedRep = (() => {
  "use strict";

  // Review intervals in ms: grow after correct input, shrink after errors.
  const INTERVALS = [
    60 * 1000,        // 1 min
    5 * 60 * 1000,    // 5 min
    15 * 60 * 1000,   // 15 min
    60 * 60 * 1000,   // 1 h
    4 * 60 * 60 * 1000,// 4 h
    24 * 60 * 60 * 1000,   // 1 day
    3 * 24 * 60 * 60 * 1000, // 3 days
    7 * 24 * 60 * 60 * 1000, // 1 week
    21 * 24 * 60 * 60 * 1000 // 3 weeks
  ];

  const MIN_SAMPLES_FOR_WEAK = 5;  // below this a key is not judged "weak"
  const MIN_SAMPLES_FOR_CONF = 3;  // below this confidence is "no data"

  function keyState(ch) {
    const db = Store.db();
    if (!db.keys[ch]) {
      db.keys[ch] = { n: 0, err: 0, first: 0, timesSum: 0, timesN: 0, sr: { idx: 0, due: 0 }, lastTs: 0 };
    }
    return db.keys[ch];
  }

  // Record one keystroke event for the intended key `ch`.
  // correct: whether the intended key was hit correctly
  // reactionMs: time since previous keystroke
  // prevCh: previously intended character (for bigram stats)
  // errType: "adjacent" | "transposition" | "omission" | "other"
  function record(ch, correct, reactionMs, prevCh, errType) {
    const db = Store.db();
    const k = keyState(ch);
    const now = Date.now();
    k.n++;
    k.lastTs = now;
    if (correct) {
      k.first++;
      if (k.sr.idx < INTERVALS.length - 1) k.sr.idx++;
      k.sr.due = now + INTERVALS[k.sr.idx];
    } else {
      k.err++;
      k.sr.idx = 0; // shrink: review again soon
      k.sr.due = now + INTERVALS[0];
    }
    if (typeof reactionMs === "number" && isFinite(reactionMs) && reactionMs > 0) {
      k.timesSum += reactionMs;
      k.timesN++;
    }
    if (prevCh) {
      const bg = prevCh + ch;
      if (!db.bigrams[bg]) db.bigrams[bg] = { n: 0, err: 0 };
      db.bigrams[bg].n++;
      if (!correct) db.bigrams[bg].err++;
    }
    Store.save();
    return k;
  }

  function errRate(k) { return k.n ? k.err / k.n : 0; }
  function avgReaction(k) { return k.timesN ? k.timesSum / k.timesN : 0; }

  // Confidence 0..1 per key (1 = solid, 0 = weak). null = not enough data.
  function confidence(ch) {
    const k = Store.db().keys[ch];
    if (!k || k.n < MIN_SAMPLES_FOR_CONF) return null;
    const t = Store.settings().thresholds;
    let score = 1;
    score -= Math.min(1, errRate(k) / (t.errRate * 4));            // 4x threshold -> 0
    score -= 0.5 * Math.min(1, Math.max(0, (avgReaction(k) - t.reactionMs) / (3 * t.reactionMs)));
    if (k.sr.due > Date.now()) score += 0.05; // currently reviewed fine
    return Math.max(0, Math.min(1, score));
  }

  // A key counts as weak if error rate or reaction time exceeds the
  // configured thresholds (and enough samples exist).
  function isWeak(ch) {
    const k = Store.db().keys[ch];
    if (!k || k.n < MIN_SAMPLES_FOR_WEAK) return false;
    const t = Store.settings().thresholds;
    return errRate(k) > t.errRate || avgReaction(k) > t.reactionMs;
  }

  function weakKeys() {
    const out = [];
    for (const ch of Object.keys(Store.db().keys)) {
      if (isWeak(ch)) out.push(ch);
    }
    out.sort((a, b) => (confidence(a) ?? 1) - (confidence(b) ?? 1));
    return out;
  }

  // Keys whose spaced-repetition review is due now.
  function dueKeys(now) {
    now = now || Date.now();
    const out = [];
    for (const ch of Object.keys(Store.db().keys)) {
      const k = Store.db().keys[ch];
      if (k.n > 0 && k.sr.due <= now) out.push(ch);
    }
    out.sort((a, b) => Store.db().keys[a].sr.due - Store.db().keys[b].sr.due);
    return out;
  }

  // Map key -> confidence for the heatmap (only keys with enough data).
  function heatmap() {
    const map = {};
    for (const ch of Object.keys(Store.db().keys)) {
      const c = confidence(ch);
      if (c != null) map[ch] = c;
    }
    return map;
  }

  // Pick natural words/sentences that contain `ch`.
  function itemsWith(ch, count) {
    const words = LessonData.WORD_BANK.filter(w => w.indexOf(ch) !== -1);
    const sents = LessonData.SENTENCE_BANK.filter(s => s.indexOf(ch) !== -1);
    const pool = sents.concat(words, words);
    const out = [];
    for (let i = 0; i < count && pool.length; i++) {
      out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    return out;
  }

  // Small drill strings built around `chars` (fallback when no words fit).
  function drillsAround(chars, count) {
    const out = [];
    for (const c of chars) {
      out.push(c + c + c + " " + c + c);
      for (const d of chars) {
        if (d !== c) out.push((c + d).repeat(3));
      }
    }
    while (out.length < count * 3) {
      let s = "";
      const len = 5 + Math.floor(Math.random() * 4);
      for (let i = 0; i < len; i++) {
        s += chars[Math.floor(Math.random() * chars.length)];
        if (i % 4 === 3) s += " ";
      }
      out.push(s.trim());
    }
    return out;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // Review exercise: dynamically enriched with the currently due characters.
  function reviewItems(count, now) {
    let chars = dueKeys(now);
    if (!chars.length) chars = weakKeys().slice(0, 8);
    if (!chars.length) chars = ["a","s","d","f","j","k","l","ö"];
    const items = [];
    for (const ch of chars) {
      const natural = itemsWith(ch, 2);
      items.push.apply(items, natural);
      if (natural.length < 2) items.push(drillsAround([ch], 1)[0]);
    }
    items.push.apply(items, drillsAround(chars, count));
    return shuffle(items).slice(0, count);
  }

  // Weakness-training session: built only from the weakest keys.
  function weakItems(count) {
    const chars = weakKeys().slice(0, 10);
    if (!chars.length) return reviewItems(count);
    const items = [];
    for (const ch of chars) {
      items.push.apply(items, itemsWith(ch, 3));
    }
    items.push.apply(items, drillsAround(chars, count));
    return shuffle(items).slice(0, count);
  }

  // Classify an error for the intended key `expected` given the pressed `actual`
  // and the surrounding text.
  function classifyError(expected, actual, nextChar) {
    if (nextChar && actual === nextChar) return "transposition";
    if (KeyboardUI.isNeighbor(expected, actual)) return "adjacent";
    return "other";
  }

  return {
    INTERVALS,
    record, confidence, isWeak, weakKeys, dueKeys, heatmap,
    reviewItems, weakItems, classifyError, errRate, avgReaction
  };
})();
