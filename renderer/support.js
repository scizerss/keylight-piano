import { IS_NATIVE_HOST } from './platform.js'
import { addDesktopLabels, tr } from './i18n.js'
import { parseState, recordLaunch, recordShown, shouldOfferSupport, snooze, neverAgain, serialise } from './support-reminder.js'

// Only this module and the marked HTML contain the desktop contribution copy.
const labels = {
  "fr": {
    "Donate to Keylight": "Faire un don à Keylight",
    "Donate": "Faire un don",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "Si Keylight vous aide à travailler, un don me permet de le tester sur davantage de claviers.",
    "Maybe later": "Peut-être plus tard",
    "Don't ask again": "Ne plus demander",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "Keylight est gratuit sur Mac et Windows. Les dons m’aident à le tester sur davantage de claviers.",
    "Free, open-source piano learning with falling notes and glowing keys.": "Apprentissage du piano gratuit et open source, avec notes qui tombent et touches lumineuses.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "Je développe Keylight sur mon temps libre. Votre don m’aide à le tester sur davantage de claviers.",
    "Every desktop feature is free. You can practise offline without an account.": "Toutes les fonctions sur ordinateur sont gratuites. Vous pouvez vous entraîner hors ligne, sans compte.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "Donnez une fois ou chaque mois sur Ko-fi. La page s’ouvre dans votre navigateur et gère le paiement. Keylight ne voit jamais vos informations de paiement.",
    "Continue for free": "Continuer gratuitement",
    "Donate on Ko-fi": "Donner sur Ko-fi",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "Apprentissage du piano gratuit et open source, avec notes qui tombent et touches lumineuses. L’app fonctionne hors ligne, sans compte, et ne collecte rien.",
    "Your browser could not remember this choice.": "Votre navigateur n’a pas pu enregistrer ce choix."
  },
  "de": {
    "Donate to Keylight": "Keylight unterstützen",
    "Donate": "Spenden",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "Wenn Keylight dir beim Üben geholfen hat, hilft mir eine Spende, es auf mehr Keyboards zu testen.",
    "Maybe later": "Vielleicht später",
    "Don't ask again": "Nicht mehr fragen",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "Keylight ist auf Mac und Windows kostenlos. Spenden helfen mir, es auf mehr Keyboards zu testen.",
    "Free, open-source piano learning with falling notes and glowing keys.": "Kostenlos und quelloffen: Klavierlernen mit fallenden Noten und leuchtenden Tasten.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "Ich entwickle Keylight in meiner Freizeit. Deine Spende hilft mir, es auf mehr Keyboards zu testen.",
    "Every desktop feature is free. You can practise offline without an account.": "Alle Funktionen am Computer sind kostenlos. Du kannst offline und ohne Konto üben.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "Spende einmalig oder monatlich über Ko-fi. Es öffnet sich in deinem Browser und wickelt die Zahlung ab. Keylight sieht deine Zahlungsdaten nie.",
    "Continue for free": "Kostenlos weiter",
    "Donate on Ko-fi": "Auf Ko-fi spenden",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "Kostenlos und quelloffen: Klavierlernen mit fallenden Noten und leuchtenden Tasten. Es funktioniert offline, braucht kein Konto und sammelt nichts.",
    "Your browser could not remember this choice.": "Dein Browser konnte diese Auswahl nicht speichern."
  },
  "sv": {
    "Donate to Keylight": "Donera till Keylight",
    "Donate": "Donera",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "Om Keylight har hjälpt dig att öva kan en donation hjälpa mig att testa appen på fler klaviaturer.",
    "Maybe later": "Kanske senare",
    "Don't ask again": "Fråga inte igen",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "Keylight är gratis på Mac och Windows. Donationer hjälper mig att testa appen på fler klaviaturer.",
    "Free, open-source piano learning with falling notes and glowing keys.": "Gratis pianoinlärning med öppen källkod, med fallande noter och lysande tangenter.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "Jag bygger Keylight på min fritid. Din donation hjälper mig att testa appen på fler klaviaturer.",
    "Every desktop feature is free. You can practise offline without an account.": "Alla funktioner på datorn är gratis. Du kan öva offline utan konto.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "Ge en gång eller varje månad på Ko-fi. Det öppnas i webbläsaren och sköter betalningen. Keylight ser aldrig dina betalningsuppgifter.",
    "Continue for free": "Fortsätt gratis",
    "Donate on Ko-fi": "Donera på Ko-fi",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "Gratis pianoinlärning med öppen källkod, med fallande noter och lysande tangenter. Fungerar offline, kräver inget konto och samlar inte in något.",
    "Your browser could not remember this choice.": "Webbläsaren kunde inte spara ditt val."
  },
  "ar": {
    "Donate to Keylight": "التبرّع لدعم Keylight",
    "Donate": "تبرّع",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "إذا ساعدك Keylight في التدرّب، فتبرّعك يساعدني على اختباره مع المزيد من لوحات المفاتيح.",
    "Maybe later": "ربما لاحقًا",
    "Don't ask again": "لا تسألني مجددًا",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "Keylight مجاني على Mac وWindows. تساعدني التبرّعات على اختباره مع المزيد من لوحات المفاتيح.",
    "Free, open-source piano learning with falling notes and glowing keys.": "تطبيق مجاني مفتوح المصدر لتعلّم البيانو بنغمات متساقطة ومفاتيح مضيئة.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "أطوّر Keylight في وقت فراغي. يساعدني تبرّعك على اختباره مع المزيد من لوحات المفاتيح.",
    "Every desktop feature is free. You can practise offline without an account.": "كل ميزات نسخة الحاسوب مجانية. يمكنك التدرّب دون إنترنت ودون حساب.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "تبرّع مرّة واحدة أو شهريًا عبر Ko-fi. يفتح الموقع في متصفّحك ويتولّى الدفع. لا يطّلع Keylight أبدًا على تفاصيل الدفع.",
    "Continue for free": "المتابعة مجانًا",
    "Donate on Ko-fi": "التبرّع عبر Ko-fi",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "تطبيق مجاني مفتوح المصدر لتعلّم البيانو بنغمات متساقطة ومفاتيح مضيئة. يعمل دون إنترنت ولا يحتاج إلى حساب ولا يجمع أي بيانات.",
    "Your browser could not remember this choice.": "تعذّر على المتصفح حفظ اختيارك."
  },
  "es": {
    "Donate to Keylight": "Dona a Keylight",
    "Donate": "Donar",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "Si Keylight te ha ayudado a practicar, una donación me ayuda a probarlo en más teclados.",
    "Maybe later": "Quizá más tarde",
    "Don't ask again": "No volver a preguntar",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "Keylight es gratis en Mac y Windows. Las donaciones me ayudan a probarlo en más teclados.",
    "Free, open-source piano learning with falling notes and glowing keys.": "Aprendizaje de piano gratuito y de código abierto, con notas que caen y teclas que brillan.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "Creo Keylight en mi tiempo libre. Tu donación me ayuda a probarlo en más teclados.",
    "Every desktop feature is free. You can practise offline without an account.": "Todas las funciones de escritorio son gratuitas. Puedes practicar sin conexión y sin cuenta.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "Dona una vez o cada mes en Ko-fi. Se abre en tu navegador y allí se gestiona el pago. Keylight nunca ve tus datos de pago.",
    "Continue for free": "Seguir gratis",
    "Donate on Ko-fi": "Donar en Ko-fi",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "Aprendizaje de piano gratuito y de código abierto, con notas que caen y teclas que brillan. Funciona sin conexión, no necesita cuenta y no recopila nada.",
    "Your browser could not remember this choice.": "El navegador no ha podido guardar tu elección."
  },
  "pt-BR": {
    "Donate to Keylight": "Doar para o Keylight",
    "Donate": "Doar",
    "If Keylight has helped you practise, a donation helps me test it on more keyboards.": "Se o Keylight ajudou você a praticar, uma doação me ajuda a testá-lo em mais teclados.",
    "Maybe later": "Talvez depois",
    "Don't ask again": "Não perguntar de novo",
    "Keylight is free on Mac and Windows. Donations help me test it on more keyboards.": "O Keylight é grátis no Mac e no Windows. As doações me ajudam a testá-lo em mais teclados.",
    "Free, open-source piano learning with falling notes and glowing keys.": "Aplicativo gratuito e de código aberto para aprender piano, com notas que caem e teclas que acendem.",
    "I build Keylight in my spare time. Your donation helps me test it on more keyboards.": "Eu desenvolvo o Keylight no meu tempo livre. Sua doação me ajuda a testá-lo em mais teclados.",
    "Every desktop feature is free. You can practise offline without an account.": "Todos os recursos para computador são gratuitos. Você pode praticar offline, sem conta.",
    "Give once or monthly on Ko-fi. It opens in your browser and handles the payment. Keylight never sees your payment details.": "Doe uma vez ou todo mês no Ko-fi. Ele abre no navegador e cuida do pagamento. O Keylight nunca vê seus dados de pagamento.",
    "Continue for free": "Continuar grátis",
    "Donate on Ko-fi": "Doar no Ko-fi",
    "Free, open-source piano learning with falling notes and glowing keys. It works offline, needs no account and collects nothing.": "Aplicativo gratuito e de código aberto para aprender piano, com notas que caem e teclas que acendem. Funciona offline, não exige conta e não coleta nada.",
    "Your browser could not remember this choice.": "O navegador não conseguiu salvar sua escolha."
  }
}
if (!IS_NATIVE_HOST) addDesktopLabels(labels)

// Support contributions and reminders are desktop features.
if (IS_NATIVE_HOST) {
  for (const el of document.querySelectorAll('[data-support], .support-card, #supportReminder, #obSupportHint')) el.remove()
  document.getElementById('supportDialog')?.remove()   // it holds the Ko-fi link
}
// On mobile, a detached stand-in keeps the listeners below harmless.
const dialog = document.getElementById('supportDialog') || document.createElement('dialog')
const card = document.getElementById('supportReminder')
const seenKey = 'lumi.supportOfferSeen'
const stateKey = 'lumi.support'

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch (error) {
    if (!(error instanceof DOMException)) throw error
    return null
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch (error) {
    if (!(error instanceof DOMException)) throw error
    return false
  }
}

function rememberOffer() {
  if (!write(seenKey, '1')) document.getElementById('supportStorage').textContent = tr('Your browser could not remember this choice.')
}

// The reminder state lives in 'lumi.support'. It is read each time it is needed, so a change made
// elsewhere (or by hand) counts. A profile that saw the first offer before the reminder existed
// starts its countdown on the day it updates.
function loadState() {
  return parseState(read(stateKey), Date.now(), read(seenKey) === '1')
}

function saveState(state) {
  write(stateKey, serialise(state))
}

function hideCard() {
  card.classList.add('hidden')
}

function openSupport() {
  if (IS_NATIVE_HOST) return
  if (dialog.open) return
  rememberOffer()
  saveState(recordShown(loadState(), Date.now()))
  hideCard()
  dialog.showModal()
}

for (const button of document.querySelectorAll('[data-support]')) button.addEventListener('click', openSupport)
dialog.addEventListener('keydown', (event) => event.stopPropagation())
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close()
  }
})

window.addEventListener('keylight:first-run-complete', () => {
  if (IS_NATIVE_HOST) return
  if (read(seenKey) === '1') return
  openSupport()
})

// One launch is counted per app start. A first launch only stores the starting state.
if (!IS_NATIVE_HOST) {
  const state = loadState()
  saveState(recordLaunch(state))   // every start counts, the first one too
}

// A calm moment: the user is back on Home after passing a song or a course item. The card is never shown
// on another screen, during setup or while a dialog is open.
function calmOk() {
  const onboarding = document.getElementById('onboarding')
  if (document.body.dataset.screen !== 'home') return false
  if (onboarding && !onboarding.classList.contains('hidden')) return false
  return !document.querySelector('dialog[open]')
}

window.addEventListener('keylight:calm-moment', () => {
  if (IS_NATIVE_HOST) return
  if (!calmOk() || !card.classList.contains('hidden')) return
  if (shouldOfferSupport(loadState(), Date.now(), 'calm')) card.classList.remove('hidden')
})

card?.querySelector('[data-reminder="support"]').addEventListener('click', openSupport)
card?.querySelector('[data-reminder="later"]').addEventListener('click', () => {
  saveState(snooze(loadState(), Date.now()))
  hideCard()
})
card?.querySelector('[data-reminder="never"]').addEventListener('click', () => {
  saveState(neverAgain(loadState()))
  hideCard()
})
