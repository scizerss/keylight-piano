// VM tests evaluate small renderer functions without loading app.js or its DOM.
// Supply the same message formatters and note names that those functions import.
const { tr, trHtml, countText, handSide, noteNames, noteRange, isolate, language, listText } = require('../renderer/messages.js')
module.exports = { ...require('../renderer/page-hold.js'), tr, trHtml, countText, handSide, noteNames, noteRange, isolate, language, listText }
