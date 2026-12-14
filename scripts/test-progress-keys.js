// Unit test for renderer/progress-keys.js: node scripts/test-progress-keys.js
// Reset progress clears every score and progress key (best accuracy too) and keeps favourites, bookmarks, Jam and settings.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

;(async () => {
  const { isProgressKey } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'progress-keys.js')).href)
  const cleared = [
    'lumi.best.imported:a', 'lumi.best.songs/x.mid', 'lumi.bestacc.imported:a', 'lumi.bestacc.songs/x.mid.cover-v1.beginner.48-72',
    'lumi.bestctx.imported:a', 'lumi.game.g1', 'lumi.lesson.l1.PLAY', 'lumi.lessonwatched.l1', 'lumi.lessonpractised.l1',
    'lumi.exercise.e1', 'lumi.exercise.e1.bpm', 'lumi.course', 'lumi.practice', 'lumi.practice.stats', 'lumi.days', 'lumi.streak.count',
    'lumi.streak.last', 'lumi.recent', 'lumi.guided.progress.s', 'lumi.guided.weak.s', 'lumi.guided.section.s', 'lumi.guided.session.s'
  ]
  const kept = [
    'lumi.settings', 'lumi.fav.imported:a', 'lumi.bookmarks.s', 'lumi.jam', 'lumi.jam.draft', 'lumi.guided.mode', 'lumi.guided.hand',
    'lumi.guided.rate', 'lumi.onboarded', 'keylight.autoBackupAt', 'lumi.bestaccx', 'lumi.libview', ''
  ]
  for (const k of cleared) assert.ok(isProgressKey(k), 'cleared: ' + k)
  for (const k of kept) assert.ok(!isProgressKey(k), 'kept: ' + k)
  assert.equal(isProgressKey(null), false)
  console.log(`progress-keys: ${cleared.length} cleared, ${kept.length} kept`)
})().catch((e) => { console.error(e); process.exit(1) })
