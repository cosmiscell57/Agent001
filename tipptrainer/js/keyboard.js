// Module: virtual QWERTZ keyboard
// Rendering, 10-finger mapping, key adjacency (for error classification)
// and confidence heatmap coloring.

const KeyboardUI = (() => {
  "use strict";

  // German QWERTZ layout (note: z and y are swapped vs. QWERTY).
  const ROWS = [
    ["1","2","3","4","5","6","7","8","9","0","ß","´"],
    ["q","w","e","r","t","z","u","i","o","p","ü","+"],
    ["a","s","d","f","g","h","j","k","l","ö","ä","#"],
    ["y","x","c","v","b","n","m",",",".","-"]
  ];

  // key -> finger id
  const FINGERS = {
    "1":"lp","q":"lp","a":"lp","y":"lp","ß":"lp","´":"lp",
    "2":"lr","w":"lr","s":"lr","x":"lr",
    "3":"lm","e":"lm","d":"lm","c":"lm",
    "4":"li","r":"li","f":"li","v":"li",
    "5":"li","t":"li","g":"li","b":"li",
    "6":"ri","z":"ri","h":"ri","n":"ri",
    "7":"ri","u":"ri","j":"ri","m":"ri",
    "8":"rm","i":"rm","k":"rm",",":"rm",
    "9":"rr","o":"rr","l":"rr",".":"rr",
    "0":"rp","p":"rp","ö":"rp","-":"rp","ü":"rp","ä":"rp","+":"rp","#":"rp",
    " ":"th"
  };

  const FINGER_NAMES = {
    lp: "linker kleiner Finger",
    lr: "linker Ringfinger",
    lm: "linker Mittelfinger",
    li: "linker Zeigefinger",
    ri: "rechter Zeigefinger",
    rm: "rechter Mittelfinger",
    rr: "rechter Ringfinger",
    rp: "rechter kleiner Finger",
    th: "Daumen"
  };

  const FINGER_COLORS = {
    lp: "#ef5350", lr: "#ff8a65", lm: "#ffd54f", li: "#aed581",
    ri: "#4db6ac", rm: "#4fc3f7", rr: "#64b5f6", rp: "#9575cd",
    th: "#90a4ae"
  };

  // Approximate grid coordinates per key (used to derive physical neighbors).
  const COORDS = {};
  ROWS.forEach((row, y) => {
    const off = [0.75, 0.25, 0.75, 1.25][y] || 0;
    row.forEach((ch, x) => { COORDS[ch] = { x: x + off, y: y }; });
  });
  COORDS[" "] = { x: 5.5, y: 4 };

  const NEIGHBORS = {};
  for (const a of Object.keys(COORDS)) {
    NEIGHBORS[a] = Object.keys(COORDS).filter(b =>
      b !== a &&
      Math.abs(COORDS[a].x - COORDS[b].x) <= 1.35 &&
      Math.abs(COORDS[a].y - COORDS[b].y) <= 1.05
    );
  }

  function isNeighbor(a, b) {
    return (NEIGHBORS[a] || []).indexOf(b) !== -1;
  }

  function fingerOf(ch) {
    return FINGERS[ch] || null;
  }

  function displayChar(ch) {
    return ch === " " ? "Leertaste" : ch.toUpperCase();
  }

  // Render the keyboard into `container` and return a small control API.
  function render(container) {
    container.innerHTML = "";
    const kb = document.createElement("div");
    kb.className = "kb";
    const keyEls = {};

    ROWS.forEach(row => {
      const r = document.createElement("div");
      r.className = "kb-row";
      row.forEach(ch => {
        const k = document.createElement("div");
        k.className = "key";
        k.dataset.key = ch;
        k.innerHTML = '<span class="lbl">' + displayChar(ch) + "</span>" +
          '<span class="fdot" style="background:' + (FINGER_COLORS[FINGERS[ch]] || "#999") + '"></span>';
        r.appendChild(k);
        keyEls[ch] = k;
      });
      kb.appendChild(r);
    });

    const spaceRow = document.createElement("div");
    spaceRow.className = "kb-row";
    const space = document.createElement("div");
    space.className = "key space";
    space.dataset.key = " ";
    space.innerHTML = '<span class="lbl">Leertaste</span>' +
      '<span class="fdot" style="background:' + FINGER_COLORS.th + '"></span>';
    spaceRow.appendChild(space);
    kb.appendChild(spaceRow);
    keyEls[" "] = space;

    container.appendChild(kb);

    let nextKey = null;

    function clearMarks() {
      Object.keys(keyEls).forEach(ch => {
        keyEls[ch].classList.remove("next", "hit", "miss", "newkey", "heat");
        keyEls[ch].style.background = "";
      });
      nextKey = null;
    }

    return {
      el: kb,
      keyEls: keyEls,
      clear: clearMarks,
      // Highlight the next key to press.
      setNext(ch) {
        if (nextKey && keyEls[nextKey]) keyEls[nextKey].classList.remove("next");
        nextKey = ch;
        if (ch && keyEls[ch]) keyEls[ch].classList.add("next");
      },
      // Short green/red flash on a key.
      flash(ch, ok) {
        const k = keyEls[ch];
        if (!k) return;
        k.classList.remove("hit", "miss");
        void k.offsetWidth; // restart animation
        k.classList.add(ok ? "hit" : "miss");
        setTimeout(() => k.classList.remove("hit", "miss"), 350);
      },
      // Mark newly introduced lesson keys.
      markNew(keys) {
        keys.forEach(ch => { if (keyEls[ch]) keyEls[ch].classList.add("newkey"); });
      },
      // Heatmap: map of key -> confidence 0..1 (green = solid, red = weak).
      setHeat(confMap) {
        clearMarks();
        Object.keys(keyEls).forEach(ch => {
          const c = confMap[ch];
          if (c == null) return;
          keyEls[ch].classList.add("heat");
          keyEls[ch].style.background = "hsl(" + Math.round(c * 120) + ", 65%, 62%)";
        });
      }
    };
  }

  return { ROWS, FINGERS, FINGER_NAMES, FINGER_COLORS, NEIGHBORS, COORDS, isNeighbor, fingerOf, render };
})();
