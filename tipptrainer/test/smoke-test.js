// Smoke test for the non-UI modules (lessons, keyboard, spaced, stats).
// Run with: node test/smoke-test.js
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

// Minimal browser stubs so the plain-script modules load under Node.
const storage = {};
const sandbox = {
  console: console,
  localStorage: {
    getItem: k => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: k => { delete storage[k]; }
  },
  window: { devicePixelRatio: 1 }
};
vm.createContext(sandbox);

const jsDir = path.join(__dirname, "..", "js");
for (const f of ["lessons.js", "keyboard.js", "spaced.js", "stats.js"]) {
  vm.runInContext(fs.readFileSync(path.join(jsDir, f), "utf8"), sandbox, { filename: f });
}

const testCode = `
const tests = [];
function t(name, cond) { tests.push([name, !!cond]); }

// --- lessons / exercise generator ---
const A = upto => Array.from(LessonData.allowedChars(upto)).sort();
t("L1 allows only f/j/space", JSON.stringify(A(1)) === JSON.stringify([" ","f","j"].sort()));
const a4 = A(4);
t("L4 has full home row", ["a","s","d","f","g","h","j","k","l","ö"].every(c => a4.includes(c)));
const items1 = LessonData.buildItems(1, 40);
t("L1 item count", items1.length === 40);
t("L1 items only f/j/space", items1.every(s => Array.from(s).every(c => " fj".includes(c))));
const a13 = new Set(A(13));
const items13 = LessonData.buildItems(13, 80);
t("L13 items use only allowed chars", items13.every(s => Array.from(s).every(c => a13.has(c))));
t("L13 reaches ß words", items13.some(s => s.includes("ß")));
const items24 = LessonData.buildItems(24, 30);
t("L24 (all chars) item count", items24.length === 30);
t("24 lessons defined", LessonData.LESSONS.length === 24);
t("every lesson has title+intro", LessonData.LESSONS.every(l => l.title && l.intro));

// --- keyboard adjacency / fingers ---
t("a and s are neighbors", KeyboardUI.isNeighbor("a", "s"));
t("f has left index finger", KeyboardUI.fingerOf("f") === "li");
t("space is thumb", KeyboardUI.fingerOf(" ") === "th");
t("qwertz: z on left half", KeyboardUI.COORDS["z"].x < KeyboardUI.COORDS["u"].x);

// --- spaced repetition + weakness ---
const now = Date.now();
for (let i = 0; i < 5; i++) SpacedRep.record("f", true, 300, null, null);
let kf = Store.db().keys["f"];
t("interval grows on correct", kf.sr.idx >= 4);
t("due is in the future", kf.sr.due > now);
SpacedRep.record("f", false, 300, null, "other");
kf = Store.db().keys["f"];
t("interval shrinks on error", kf.sr.idx === 0);
const cf = SpacedRep.confidence("f");
t("confidence in [0,1]", cf >= 0 && cf <= 1);
SpacedRep.record("a", true, 200, "f", null);
t("bigram fa tracked", !!Store.db().bigrams["fa"]);
for (let i = 0; i < 10; i++) SpacedRep.record("x", i < 3, 100, null, "adjacent");
t("x flagged weak (30% errors)", SpacedRep.isWeak("x"));
t("weakKeys contains x", SpacedRep.weakKeys().includes("x"));
t("f weak right after its error (1/6 = 16.7%)", SpacedRep.isWeak("f"));
for (let i = 0; i < 20; i++) SpacedRep.record("f", true, 300, null, null); // errRate drops to 1/26 ≈ 3.8%
t("f not weak after clean streak", !SpacedRep.isWeak("f"));
t("transposition classified", SpacedRep.classifyError("a", "b", "b") === "transposition");
t("adjacent classified", SpacedRep.classifyError("a", "s", null) === "adjacent");
t("other classified", SpacedRep.classifyError("a", "p", null) === "other");
const ri = SpacedRep.reviewItems(12);
t("review items count+type", ri.length === 12 && ri.every(s => typeof s === "string" && s.length > 0));
const wi = SpacedRep.weakItems(10);
t("weak items count", wi.length === 10);
const hm = SpacedRep.heatmap();
t("heatmap covers practiced keys", "f" in hm && "x" in hm);

// --- store: streak, lessons, export/import ---
Store.reset();
const day = 24 * 3600 * 1000;
const s = { ts: 0, dur: 60, mode: "daily", lessonId: null, chars: 100, errors: 1, wpm: 20, errRate: 0.01 };
Store.addSession(Object.assign({}, s, { ts: Date.now() }));
Store.addSession(Object.assign({}, s, { ts: Date.now() - day }));
Store.addSession(Object.assign({}, s, { ts: Date.now() - 2 * day }));
t("streak = 3", Store.streak() === 3);
const r1 = Store.recordLessonResult(1, { mode: "test", wpm: 45, errRate: 0.03 });
t("test passed unlocks", r1.passed === true && Store.lessonState(1).done === true);
t("3 stars for fast+clean", r1.stars === 3);
t("lesson 2 unlocked", Store.isUnlocked(2) === true);
t("lesson 3 still locked", Store.isUnlocked(3) === false);
const r2 = Store.recordLessonResult(2, { mode: "test", wpm: 20, errRate: 0.2 });
t("failed test: 0 stars, not done", r2.stars === 0 && !Store.lessonState(2).done);
const roundtrip = Store.importJson(JSON.parse(Store.exportJson()));
t("export/import roundtrip", roundtrip === true && Store.isUnlocked(2) && Store.streak() === 3);
t("totals count sessions", Store.totals().sessions === 3);
t("monthSummary has today", Object.keys(Store.monthSummary(new Date().getFullYear(), new Date().getMonth())).length >= 1);

let failed = 0;
for (const pair of tests) {
  console.log((pair[1] ? "PASS" : "FAIL") + "  " + pair[0]);
  if (!pair[1]) failed++;
}
console.log("---");
console.log(tests.length + " tests, " + failed + " failed");
if (failed) throw new Error("smoke test failed");
`;

vm.runInContext(testCode, sandbox, { filename: "smoke-test-inline.js" });
console.log("All smoke tests passed.");
