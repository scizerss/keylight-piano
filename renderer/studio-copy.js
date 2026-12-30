// Words for the Illuminated Studio look (iPhone, iPad, Mac and Windows): sentence case, no middle-dot strings, no ALL-CAPS eyebrows.
// index.html puts class "studio" on <html> (fx.js takes it off for Android); every other page keeps its existing copy. Safe to import in Node (tests): no globals are touched at load.
const studio = () => typeof document !== 'undefined' && !!document.documentElement && document.documentElement.classList.contains('studio')

// the joint between two facts in one line: "8 lessons, about 84 min" in the Studio look, "8 lessons · about 84 min" elsewhere
export const dot = () => (studio() ? (document.documentElement.lang === 'ar' ? '، ' : ', ') : ' · ')

// a label written in capitals in the source ("LEVEL 1"): sentence case in the Studio look
export const caps = (text) => {
  const t = String(text)
  // Editors already supply sentence case. Preserve nouns like "Der Kurs".
  return studio() && t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t
}

// the same, for a label built with .toUpperCase(): untouched in the Studio look
export const up = (text) => (studio() ? String(text) : String(text).toUpperCase())

// Three stars in the Studio look, five elsewhere. Progress is saved as 0 to 5 everywhere: only what is shown changes.
export const starSlots = () => (studio() ? 3 : 5)
export const starsShown = (n) => (studio() ? Math.ceil(Math.max(0, Math.min(5, n || 0)) * 3 / 5) : n)
