const assert = require('node:assert/strict')

const load = (f) => import(require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'renderer', f)).href)

;(async () => {
  const {
    DAY, REMIND_DAYS, MIN_LAUNCHES,
    initialState, parseState, shouldOfferSupport,
    recordLaunch, recordShown, snooze, neverAgain, serialise
  } = await load('support-reminder.js')

  const now = 1700000000000
  const later = now + REMIND_DAYS * DAY
  const launches = (state, count) => {
    let next = state
    for (let i = 0; i < count; i++) next = recordLaunch(next)
    return next
  }

  // A fresh user is not offered before 14 days and before 3 launches.
  const fresh = initialState(now)
  assert.equal(shouldOfferSupport(fresh, now, 'calm'), false)
  assert.equal(shouldOfferSupport(fresh, later - 1, 'calm'), false)
  assert.equal(shouldOfferSupport(launches(fresh, MIN_LAUNCHES), now, 'calm'), false)
  // ... and is offered at a calm moment once both hold.
  assert.equal(shouldOfferSupport(launches(fresh, MIN_LAUNCHES), later, 'calm'), true)

  // Never offered at any moment other than 'calm'.
  const ready = launches(fresh, MIN_LAUNCHES)
  for (const moment of ['launch', 'setup', 'play', undefined]) {
    assert.equal(shouldOfferSupport(ready, later, moment), false)
  }

  // Snooze blocks for 14 days, then allows again after 3 more launches.
  const snoozed = snooze(ready, later)
  assert.equal(shouldOfferSupport(snoozed, later, 'calm'), false)
  assert.equal(shouldOfferSupport(snoozed, later + REMIND_DAYS * DAY - 1, 'calm'), false)
  assert.equal(shouldOfferSupport(snoozed, later + REMIND_DAYS * DAY, 'calm'), false)
  assert.equal(shouldOfferSupport(launches(snoozed, MIN_LAUNCHES), later + REMIND_DAYS * DAY, 'calm'), true)

  // neverAgain blocks for ever.
  const never = neverAgain(ready)
  assert.equal(shouldOfferSupport(never, later + 1000 * DAY, 'calm'), false)

  // A legacy user is not offered on the day of the update ...
  const legacy = initialState(now, true)
  assert.equal(legacy.lastShown, now)
  assert.equal(shouldOfferSupport(launches(legacy, MIN_LAUNCHES), now, 'calm'), false)
  assert.equal(shouldOfferSupport(launches(legacy, MIN_LAUNCHES), later - 1, 'calm'), false)
  // ... but is after 14 days and 3 launches.
  assert.equal(shouldOfferSupport(launches(legacy, MIN_LAUNCHES), later, 'calm'), true)

  // parseState falls back to a fresh state on garbage input.
  const base = {
    firstLaunch: now - 20 * DAY,
    lastShown: now - 20 * DAY,
    snoozeUntil: 0,
    never: false,
    launchesSinceShown: 3
  }
  for (const bad of [null, '', 'x', '[]', 'null', '{"never":"yes"}']) {
    assert.deepEqual(parseState(bad, now), initialState(now))
  }

  // parseState repairs each malformed field.
  const repairs = (patch) => parseState(JSON.stringify({ ...base, ...patch }), now)
  assert.equal(repairs({ firstLaunch: now + 5 * DAY }).firstLaunch, now)
  assert.equal(repairs({ lastShown: now + 5 * DAY }).lastShown, now)
  assert.equal(repairs({ snoozeUntil: now + 1000 * DAY }).snoozeUntil, now + REMIND_DAYS * DAY)
  assert.equal(repairs({ firstLaunch: 0 }).firstLaunch, now)
  assert.equal(repairs({ launchesSinceShown: 999999 }).launchesSinceShown, 100000)
  assert.equal(repairs({ launchesSinceShown: -5 }).launchesSinceShown, 0)
  // A sound state is copied field by field and left alone.
  assert.deepEqual(repairs({}), base)

  // No function mutates its input.
  const frozen = Object.freeze({ ...base })
  assert.notEqual(recordLaunch(frozen), frozen)
  assert.notEqual(recordShown(frozen, now), frozen)
  assert.notEqual(snooze(frozen, now), frozen)
  assert.notEqual(neverAgain(frozen), frozen)
  shouldOfferSupport(frozen, now, 'calm')
  serialise(frozen)
  assert.deepEqual(frozen, base)

  // serialise then parseState round-trips.
  const stored = {
    firstLaunch: now - 20 * DAY,
    lastShown: now - 10 * DAY,
    snoozeUntil: now + 3 * DAY,
    never: true,
    launchesSinceShown: 7
  }
  assert.deepEqual(parseState(serialise(stored), now), stored)

  // Desktop (Mac and Windows) keeps its Donate entry points, each inside one ordered pair of the markers the mobile bundlers strip.
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'renderer', 'index.html'), 'utf8')
  const block = (name) => {
    const begin = `<!-- desktop-support:${name}:begin -->`, end = `<!-- desktop-support:${name}:end -->`
    assert.equal(page.split(begin).length, 2, `${begin} appears once`)
    assert.equal(page.split(end).length, 2, `${end} appears once`)
    assert.ok(page.indexOf(begin) < page.indexOf(end), `${name} markers are in order`)
    const inner = page.slice(page.indexOf(begin) + begin.length, page.indexOf(end))
    assert.ok(!inner.includes('desktop-support:'), `${name} does not overlap another block`)
    return inner
  }
  assert.match(block('home'), /class="iconbtn home-support" data-support [^>]*title="Donate to Keylight">.*<span>Donate<\/span><\/button>/)
  const reminder = block('reminder')
  assert.match(reminder, /data-reminder="support">Donate</)
  assert.match(reminder, /data-reminder="later"/)
  assert.match(reminder, /data-reminder="never">Don't ask again</)
  assert.match(block('settings'), /data-kw="donate donation support tip ko-fi kofi">\s*<h3>Donate to Keylight<\/h3>[\s\S]*<button class="ghost" data-support>Donate</)
  assert.match(block('about'), /id="aboutSupport" type="button" data-support><span>Donate to Keylight</)
  const dialog = block('dialog')
  assert.match(dialog, /<h2 id="supportTitle">Donate to Keylight</)
  assert.match(dialog, /<button class="primary" autofocus>Continue for free</)
  assert.match(dialog, /<a href="https:\/\/ko-fi\.com\/scizers" target="_blank" rel="noopener noreferrer">Donate on Ko-fi<\/a>/)
  assert.match(block('script'), /<script type="module" src="support\.js"><\/script>/)
  // nothing that leads to a donation sits outside the marked blocks
  const rest = page.replace(/<!-- desktop-support:(\w+):begin -->[\s\S]*?<!-- desktop-support:\1:end -->/g, '')
  assert.doesNotMatch(rest, /ko-fi|donat|data-support|supportReminder|supportDialog|support-card|home-support|aboutSupport|support(-reminder)?\.js/i)

  console.log('support-reminder: ok')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
