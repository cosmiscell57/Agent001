// Module: course data
// Lesson definitions, German word bank, German sentence bank and the
// exercise generator. Exercises only contain characters already learned.

const LessonData = (() => {
  "use strict";

  // Common German words (lowercase, umlauts included).
  // Rich in frequent German letter combinations: sch, ch, ei, ie, ung.
  const WORD_BANK = [
    "der","die","das","den","dem","des","ein","eine","einen","einem","einer","eines",
    "und","oder","aber","nicht","auch","mit","von","zu","zum","zur","auf","in","an","bei","aus",
    "für","über","unter","vor","nach","durch","gegen","ohne","um","am","im","beim",
    "immer","nie","oft","manchmal","heute","morgen","gestern","jetzt","dann","wenn","weil",
    "dass","ob","wie","wo","wann","warum","wer","was","alle","viel","wenig","mehr","weniger",
    "man","ich","du","er","sie","es","wir","ihr",
    "haus","garten","schule","kind","mann","frau","freund","freundin","lehrer","lehrerin",
    "schüler","arzt","tisch","stuhl","lampe","fenster","tür","schlüssel","buch","heft","stift",
    "bleistift","tasche","handy","computer","tastatur","maus","bildschirm","wort","satz",
    "sprache","buchstabe","name","tag","woche","monat","jahr","stunde","minute","sekunde",
    "uhr","zeit","wetter","sonne","mond","stern","himmel","wolke","regen","schnee","wind",
    "luft","erde","wasser","feuer","licht","wärme","kälte","farbe","musik","lied","tanz",
    "spiel","ball","fahrrad","auto","zug","bus","bahn","flugzeug","schiff","straße","brücke",
    "platz","park","wiese","feld","wald","berg","tal","fluss","see","meer","strand","insel",
    "stadt","dorf","land","welt","küche","zimmer","bett","schrank","kühlschrank","fernseher",
    "radio","telefon","brief","karte","geld","bank","post","apotheke","krankenhaus","polizei",
    "feuerwehr","bahnhof","flughafen","supermarkt","restaurant","hotel","koffer","rucksack",
    "gehen","kommen","machen","sagen","sehen","hören","lesen","schreiben","lernen","arbeiten",
    "spielen","schlafen","essen","trinken","fahren","laufen","singen","tanzen","lachen",
    "weinen","denken","wissen","kennen","lieben","kaufen","zahlen","öffnen","schließen",
    "beginnen","enden","finden","verlieren","gewinnen","geben","nehmen","bringen","holen",
    "wohnen","leben","fragen","antworten","verstehen","erklären","buchstabieren","tippen",
    "üben","stehen","sitzen","liegen",
    "groß","klein","gut","schlecht","schnell","langsam","hell","dunkel","warm","kalt","neu",
    "alt","jung","schön","dick","dünn","lang","kurz","hoch","niedrig","reich","arm","klug",
    "dumm","froh","traurig","müde","gesund","krank","stark","schwach","hart","weich","leicht",
    "schwer","früh","spät","laut","leise","sauber","schmutzig","voll","leer","süß","sauer",
    "bitter","salzig","heiß","kühl",
    "ja","nein","danke","bitte","hallo","tschüss","auf","wiedersehen","moment","achtung",
    "vorsicht","hilfe",
    "schuh","schuhe","schokolade","mensch","menschen","nächte","kuchen","suchen","besuchen",
    "wunsch","frisch","deutsch","englisch","frankreich","schwimmen","schwester","bruder",
    "mutter","vater","oma","opa","tochter","sohn","hund","katze","vogel","pferd","kuh",
    "huhn","ei","eier","eis","bier","liebe","ziel","seite","weit","breit","weihnachten",
    "ostern","geburtstag","wohnung","übung","bildung","zeitung","einladung","weiß","fuß",
    "spaß","draußen","außen","genießen","bisschen",
    "hausaufgaben","schreibtisch","staubsauger","wohnzimmer","schlafzimmer","badezimmer",
    "kindergarten","grundschule","universität","bibliothek","spazieren","einkaufen",
    "sommerferien","winterferien",
    "eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun","zehn","elf","zwölf",
    "zwanzig","hundert","tausend"
  ];

  // German sentences. Punctuation and special characters appear only from the
  // lesson on that character onwards (the generator filters by allowed chars).
  const SENTENCE_BANK = [
    "das haus ist groß","die schule ist offen","der hund bellt laut","die katze schläft gern",
    "wir essen brot mit käse","ich trinke gern kaffee","heute ist das wetter schön",
    "morgen fahren wir nach berlin","mein freund wohnt in münchen","die kinder spielen im garten",
    "ich lese ein buch","er schreibt einen brief","sie lernt für die prüfung","das essen schmeckt gut",
    "wir gehen spazieren","die sonne scheint hell","es regnet heute stark","ich habe hunger",
    "wie geht es dir","mir geht es gut danke","wo wohnst du","wann beginnt der unterricht",
    "der zug kommt pünktlich an","ich stehe früh auf","abends sehe ich fern","das buch ist spannend",
    "mein handy ist neu","die straße ist breit","im winter ist es kalt","im sommer fahren wir ans meer",
    "der apfel ist rot","die banane ist gelb","brot und wasser reichen","ich mache die hausaufgaben",
    "der lehrer erklärt die aufgabe","alle schüler hören zu","das spiel endet um acht uhr",
    "wir gewinnen das spiel","sie verliert ihren schlüssel","der schlüssel liegt auf dem tisch",
    "öffne die tür bitte","schließe das fenster","es ist laut in der klasse","ich verstehe die frage nicht",
    "wiederhole das bitte","sprich langsamer bitte","das wort bedeutet haus","wie schreibt man das",
    "buchstabiere es bitte","ich kann das gut","das ist richtig","das ist falsch","weiter so",
    "fast geschafft","noch einmal von vorn","die uhr zeigt zwölf","ich komme gleich","warte einen moment",
    "das dauert zu lange","beeil dich bitte","alles klar","ja natürlich","nein leider nicht",
    "vielleicht später","ich weiß es nicht","frag den lehrer","die antwort ist richtig",
    "die prüfung ist schwer","ich habe angst vor der prüfung","atme tief ein und aus","konzentriere dich",
    "du schaffst das","gib nicht auf","der computer ist schnell","die tastatur ist neu","ich tippe langsam",
    "bald tippe ich schneller","übung macht den meister","jeden tag ein bisschen besser",
    "die finger liegen auf der grundreihe","f und j sind die grundstellung","der daumen tippt die leertaste",
    "schau nicht auf die tastatur","die augen bleiben auf dem bildschirm","die nächste taste ist markiert",
    "hör auf das klickgeräusch",
    // punctuation lessons
    "das haus ist groß.","die katze schläft gern.","wie geht es dir?","gut gemacht!",
    "das ist 100 % richtig!","was ist das?","sei leise!","achtung: tür!","§ 5 des gesetzes",
    "das ist gut - das ist schlecht","er sagt: hallo","moment: ich komme gleich",
    "der preis ist 10 euro (bar)","datum: 12 / 05 / 2025","ja oder nein? (wähle eines)",
    "koordinaten: [12, 5]","menge: {a, b}","pfad: c:\\neu\\test.txt",
    "email: max@example.com","temperatur: 21 °c","a ^ 2 + b ^ 2 = c ^ 2","10 * 5 = 50",
    "ist 5 < 10? ja!","10 > 5 ist wahr","hashtag #lernen","signal: 50 % + 10 %",
    "ich bin 12 jahre alt.","die uhr zeigt 12:30.","es gibt 100 möglichkeiten.",
    "meine nummer ist 0301234567.","ich zähle bis 20.",
    "er sagt: „hallo!“","das ist ein – test","„guten morgen“, sagte sie."
  ];

  // Every character that can appear in an exercise (used by the final test).
  const ALL_CHARS = Array.from(new Set(
    ("abcdefghijklmnopqrstuvwxyzäöüß" +
     "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ" +
     "0123456789" +
     " .,!?:;-()[]{}@#~^°%§+*=<|„“-\\/").split("")
  ));

  // 24 lessons, TIPP10-style progression on a German QWERTZ keyboard.
  const LESSONS = [
    { id: 1,  title: "f und j – die Grundstellung", newKeys: ["f","j"],
      intro: "Lege die linke Hand auf a s d f und die rechte auf j k l ö. Die Zeigefinger ruhen auf den Grundstellungstasten f und j.\n\nTippe zuerst f, dann j – immer abwechselnd. Schau dabei nicht auf die Tastatur!" },
    { id: 2,  title: "d, k, s, l – die mittleren Finger", newKeys: ["d","k","s","l"],
      intro: "Die mittleren Finger der linken Hand tippen d und s, die der rechten k und l.\n\nAlle vier liegen direkt neben den Grundstellungstasten f und j." },
    { id: 3,  title: "a und ö – die kleinen Finger", newKeys: ["a","ö"],
      intro: "Die kleinen Finger erreichen die äußeren Tasten der Grundreihe: a links und ö rechts.\n\nDamit ist die Grundreihe a s d f j k l ö komplett – übe alle acht Tasten." },
    { id: 4,  title: "g und h – die Zeigefinger greifen aus", newKeys: ["g","h"],
      intro: "Die Zeigefinger greifen eine Taste nach innen: g (linke Hand) und h (rechte Hand).\n\nDie Grundreihe ist nun vollständig: a s d f g h j k l ö." },
    { id: 5,  title: "e und i – obere Reihe innen", newKeys: ["e","i"],
      intro: "Die Mittelfinger greifen in die obere Reihe: e links, i rechts.\n\nHäufige Kombinationen: ei und ie – z. B. in „ei“, „die“, „Liebe“." },
    { id: 6,  title: "r, t, z – obere Reihe links", newKeys: ["r","t","z"],
      intro: "Die linken Zeigefinger greifen r und t, der linke Mittelfinger die z (auf QWERTZ rechts neben t)." },
    { id: 7,  title: "u und o – obere Reihe rechts", newKeys: ["u","o"],
      intro: "Der rechte Zeigefinger tippt u, der rechte Ringfinger o.\n\nHäufige Kombination: „ung“ am Wortende, z. B. „Wohnung“, „Übung“." },
    { id: 8,  title: "w und p – oben außen", newKeys: ["w","p"],
      intro: "w wird mit dem linken Ringfinger getippt, p mit dem rechten kleinen Finger." },
    { id: 9,  title: "q und ü – die oberen Ecken", newKeys: ["q","ü"],
      intro: "q liegt ganz links oben (kleiner Finger), ü ganz rechts oben (kleiner Finger)." },
    { id: 10, title: "y, x, c, v – untere Reihe links", newKeys: ["y","x","c","v"],
      intro: "Die untere Reihe beginnt links mit y (kleiner Finger, QWERTZ!), dann x, c und v.\n\nMerke: Bei QWERTZ steht y links, nicht rechts wie bei QWERTY." },
    { id: 11, title: "b, n, m – untere Reihe rechts", newKeys: ["b","n","m"],
      intro: "b und n werden mit den rechten Zeigefingern getippt, m mit dem rechten Zeigefinger ganz rechts.\n\nDamit ist die Buchstaben-Tastatur komplett." },
    { id: 12, title: "ä – der rechte kleine Finger", newKeys: ["ä"],
      intro: "ä liegt rechts neben ö auf der Grundreihe und wird mit dem rechten kleinen Finger getippt.\n\nAlle drei Umlaute der Grundreihe: ö, ä – und ü oben rechts." },
    { id: 13, title: "ß – das Eszett", newKeys: ["ß"],
      intro: "ß liegt rechts oben neben der 0. Es erscheint häufig in „ß“-Wörtern wie „Straße“, „groß“, „weiß“." },
    { id: 14, title: ". und , – Punkt und Komma", newKeys: [".",","],
      intro: "Punkt und Komma liegen unten rechts, getippt mit Ringfinger und Mittelfinger der rechten Hand." },
    { id: 15, title: "- : ; – weitere Satzzeichen", newKeys: ["-",":",";"],
      intro: "Minus, Doppelpunkt und Semikolon liegen rechts neben dem Komma und Punkt (mit kleinem Finger bzw. Ringfinger)." },
    { id: 16, title: "1 bis 5 – Zahlen links", newKeys: ["1","2","3","4","5"],
      intro: "Die Zahlen Reihe beginnt oben links: 1 bis 5 mit kleinem Finger, Ringfinger, Mittelfinger und Zeigefinger der linken Hand." },
    { id: 17, title: "6 bis 0 – Zahlen rechts", newKeys: ["6","7","8","9","0"],
      intro: "6 bis 0 liegen oben rechts und werden mit der rechten Hand getippt.\n\nDatum und Uhrzeit in deutschem Format, z. B. 12.05.2025, 12:30 Uhr." },
    { id: 18, title: "! ? % § – Ausrufe-, Frage- und Sonderzeichen", newKeys: ["!","?","%","§"],
      intro: "Auf der deutschen Tastatur erreichst du ! ? % § über die Zahlenreihe (Shift bzw. AltGr)." },
    { id: 19, title: "( ) / – Klammern und Schrägstrich", newKeys: ["(",")","/"],
      intro: "Klammern und Schrägstrich liegen unten rechts neben m, , . und - bzw. in der Zahlenreihe." },
    { id: 20, title: "Großbuchstaben – die Shift-Tasten", newKeys: "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ".split(""),
      intro: "Großbuchstaben tippst du mit der Shift-Taste (links: kleiner Finger; rechts: kleiner Finger) plus dem normalen Buchstaben.\n\nAm Satzanfang und bei Namen: „Das Haus ist groß.“" },
    { id: 21, title: "[ ] { } \\ – eckige Klammern und Backslash", newKeys: ["[","]","{","}","\\"],
      intro: "Eckige Klammern und geschweifte Klammern erreichst du rechts außen über AltGr, der Backslash ebenfalls." },
    { id: 22, title: "@ # ~ ^ ° + * = < > | – Sonderzeichen", newKeys: ["@","#","~","^","°","+","*","=","<",">","|"],
      intro: "Weitere Sonderzeichen über AltGr: @ # ~ ^ ° + * = und < > | (links neben y)." },
    { id: 23, title: "„ “ – – Anführungszeichen und Gedankenstrich", newKeys: ["\u201E","\u201C","\u2013"],
      intro: "Deutsche Anführungszeichen „ “ und der Gedankenstrich – für Zitate und Einschübe.\n\nBeispiel: Er sagt: „Hallo!“ – und geht." },
    { id: 24, title: "Abschlusstest – alles Gelernte", newKeys: [], allChars: true,
      intro: "Geschafft! Im Abschlusstest mischst du alle Tasten, Zeichen, Zahlen und Großbuchstaben.\n\nBestanden ist der Test mit einer Fehlerquote innerhalb deiner Toleranz." }
  ];

  function lessonById(id) {
    return LESSONS.find(l => l.id === id) || null;
  }

  // Set of characters allowed in exercises up to (and including) lesson `upto`.
  function allowedChars(upto) {
    const set = new Set([" "]);
    for (const l of LESSONS) {
      if (l.id > upto) continue;
      if (l.allChars) return new Set(ALL_CHARS);
      for (const k of l.newKeys) set.add(k);
    }
    return set;
  }

  function inSet(str, allowed) {
    return Array.from(str).every(c => allowed.has(c));
  }

  // Capitalize the first letter of every word (used from lesson 20 on).
  function capitalizeWords(s) {
    return s.replace(/(^|\s)([a-zäöüß])/g, (m, p, c) => p + c.toUpperCase());
  }

  // Key drills for early lessons where no real words exist yet.
  function makeDrills(allowed) {
    const chars = Array.from(allowed).filter(c => c !== " ");
    const drills = [];
    for (const c of chars) drills.push(c + c + c + " " + c + c + c);
    for (let i = 0; i < chars.length && drills.length < 60; i++) {
      for (let j = i + 1; j < chars.length && drills.length < 60; j++) {
        drills.push((chars[i] + chars[j]).repeat(3));
      }
    }
    while (drills.length < 60) {
      let s = "";
      const len = 5 + Math.floor(Math.random() * 5);
      for (let i = 0; i < len; i++) {
        s += chars[Math.floor(Math.random() * chars.length)];
        if (i % 4 === 3) s += " ";
      }
      drills.push(s.trim());
    }
    return drills;
  }

  // Build `count` exercise items (words / sentences / drills) that only use
  // characters introduced up to lesson `upto`.
  function buildItems(upto, count) {
    const allowed = allowedChars(upto);
    const words = WORD_BANK.filter(w => inSet(w, allowed));
    const sents = SENTENCE_BANK.filter(s => inSet(s, allowed));
    const drills = makeDrills(allowed);
    const items = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      if (r < 0.3 && sents.length) items.push(sents[Math.floor(Math.random() * sents.length)]);
      else if (r < 0.85 && words.length) items.push(words[Math.floor(Math.random() * words.length)]);
      else items.push(drills[Math.floor(Math.random() * drills.length)]);
    }
    return upto >= 20 ? items.map(capitalizeWords) : items;
  }

  function buildExercise(upto, count) {
    return buildItems(upto, count).join(" ");
  }

  return { WORD_BANK, SENTENCE_BANK, ALL_CHARS, LESSONS, lessonById, allowedChars, buildItems, buildExercise };
})();
