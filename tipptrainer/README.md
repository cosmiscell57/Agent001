# TippTrainer

A complete, locally runnable 10-finger touch-typing trainer inspired by TIPP10.
Pure HTML/CSS/JavaScript — no build step, no server, no network, no cloud.
All progress data is stored locally in the browser (`localStorage`) and can be
exported/imported as a JSON file.

**Run it:** simply open `index.html` in any modern browser (double-click works,
no web server needed). To carry it around, copy the whole folder.

The UI is entirely in **German** (QWERTZ layout, umlauts, German number/date
formats). Code comments, identifiers and this documentation are in **English**.

## Architecture / file structure

```
index.html          page shell + all screens (German UI text)
css/style.css       light TIPP10-style design, responsive
js/lessons.js       course data: 24 lessons, German word/sentence banks,
                    exercise generator (only uses already-learned characters)
js/keyboard.js      virtual QWERTZ keyboard: rendering, 10-finger mapping,
                    key adjacency (error classification), heatmap colors
js/spaced.js        weakness detection (per-key stats, bigrams, error types),
                    spaced-repetition intervals, review/weakness generators
js/stats.js         Store: localStorage database, streak, calendar, totals,
                    canvas charts (WPM / error rate), JSON export/import
js/app.js           UI wiring + live typing engine (highlighting, blocking
                    mode, sounds, progress, stars, unlock logic)
test/smoke-test.js  Node smoke test for the non-UI modules (node test/smoke-test.js)
```

Plain `<script>` tags (no ES modules) are used on purpose, so the app also
works from `file://` without a server.

## Features

- 24 lessons (home row `asdf jklö`, then upper/lower rows, umlauts, `ß`,
  punctuation, digits, special characters, capitals), each with an intro
  screen showing the new keys on a keyboard graphic, an exercise, and a
  chapter test that unlocks the next lesson (stars 1–3 by error rate + WPM).
- Daily task (~10–15 min): current lesson + due spaced repetitions + weakest keys.
- Live typing view like TIPP10: text with current char highlighted, virtual
  keyboard below, next key + responsible finger highlighted, immediate red
  feedback on errors (errors count even without correction), optional blocking
  of faulty keys (must be typed correctly twice), toggleable sound/visual feedback.
- Weakness detection: per-key error rate, average reaction time, first-try
  success; bigrams (e.g. "ei", "sch"-pairs) and error types (adjacent,
  transposition, other). A key is "weak" above configurable thresholds
  (default: error rate > 5 %, reaction > 500 ms).
- Spaced repetition (Anki-style): intervals grow after correct input
  (1 min → 3 weeks) and shrink after errors; a review generator builds
  exercises enriched with currently due characters; dedicated
  weakness-training mode; per-key confidence shown as a keyboard heatmap
  (green = solid, red = weak).
- Statistics: WPM and error rate over time as charts, streak counter,
  monthly practice calendar, session history.
- Settings: target WPM, tolerance, error-counting mode, key blocking,
  sound, visual feedback, QWERTZ layout, weakness thresholds.
- Export/import of all progress data as JSON.

## Data model (localStorage key `tipptrainer.db.v1`)

```json
{
  "version": 1,
  "settings": { "targetWpm": 40, "tolerance": 0.08, "errorMode": "count",
                "blockFaulty": true, "sound": true, "visual": true,
                "layout": "QWERTZ", "thresholds": { "errRate": 0.05, "reactionMs": 500 } },
  "lessons": { "1": { "stars": 3, "bestWpm": 42, "bestErr": 0.02, "done": true, "attempts": 2, "lastTs": 0 } },
  "keys":    { "f": { "n": 120, "err": 3, "first": 110, "timesSum": 40000, "timesN": 120,
                      "sr": { "idx": 4, "due": 0 }, "lastTs": 0 } },
  "bigrams": { "ei": { "n": 30, "err": 1 } },
  "sessions": [ { "ts": 0, "dur": 720, "mode": "test", "lessonId": 1,
                  "chars": 300, "errors": 4, "wpm": 25.0, "errRate": 0.013 } ]
}
```

## Extending the course

Add or edit entries in `LESSONS` in `js/lessons.js` — the exercise generator,
tests, unlock logic and weakness system pick them up automatically. New words
and sentences just go into `WORD_BANK` / `SENTENCE_BANK`.
