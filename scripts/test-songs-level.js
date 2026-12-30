// Songs by level: the text under a cover, "My level", the one-tap filters, the remembered order. node scripts/test-songs-level.js
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { pathToFileURL } = require('node:url')

const dir = path.join(__dirname, '..', 'renderer')
async function main() {
  const D = await import(pathToFileURL(path.join(dir, 'discover.js')).href)
  const app = fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
  const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, 'slice ' + a); return app.slice(i, j) }
  const LEVELS = ['Level 1', 'Level 2', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Virtuoso']

  // ---- the line under the cover ----
  assert.equal(D.levelLine('Easy', 86), 'Best 86%, Easy')
  assert.equal(D.levelLine('Easy', 0), 'Easy', 'no score is invented')
  assert.equal(D.levelLine('', 40), 'Best 40%'); assert.equal(D.levelLine('', 0), '')

  // ---- My level ----
  const songs = LEVELS.map((level) => ({ title: level, level })), three = (...l) => (s) => l.includes(s.level)
  const mine = (e, ...l) => D.myLevels(LEVELS, e, songs, three(...l))
  assert.deepEqual(mine('new'), ['Level 1', 'Level 2']); assert.deepEqual(mine(''), ['Level 1', 'Level 2'], 'nobody asked: start at the start')
  assert.deepEqual(mine('some'), ['Beginner', 'Easy']); assert.deepEqual(mine('experienced'), ['Intermediate', 'Advanced'])
  assert.deepEqual(mine('some', 'Beginner'), ['Beginner', 'Easy'], 'all stars at the lower of the two changes nothing')
  assert.deepEqual(mine('some', 'Easy'), ['Easy', 'Intermediate'], 'all stars at the upper one: one step up')
  assert.deepEqual(mine('new', 'Intermediate'), ['Intermediate', 'Advanced'], 'a harder song counts as well')
  assert.deepEqual(mine('experienced', 'Virtuoso'), ['Advanced', 'Virtuoso'], 'never past the last two')
  assert.deepEqual(mine('some', 'Level 1'), ['Beginner', 'Easy'], 'an easy song never takes you down')

  // ---- the filters combine ----
  const lib = [
    { title: 'a', level: 'Easy', artist: 'Bach' }, { title: 'b', level: 'Easy', artist: 'Keylight Originals' },
    { title: 'c', level: 'Virtuoso', artist: 'Keylight Originals' }, { title: 'd', imported: true, artist: 'Me' }
  ]
  const show = (f, fits = () => true) => D.applyFilter(lib, f, () => 60, fits, ['Beginner', 'Easy']).map((s) => s.title).join('')
  assert.equal(show({}), 'abcd'); assert.equal(show({ mine: 'yes' }), 'ab', 'a song of your own has no level')
  assert.equal(show({ originals: 'yes' }), 'bc'); assert.equal(show({ mine: 'yes', originals: 'yes' }), 'b')
  assert.equal(show({ mine: 'yes', fits: 'yes' }, (s) => s.title === 'a'), 'a')

  // ---- what is saved: old filters still open, new ones only when on, and one level beats My level ----
  assert.deepEqual(D.storableFilter({ level: 'Easy', composer: '', mine: '', originals: '' }), { level: 'Easy', composer: '' })
  assert.deepEqual(D.storableFilter({ mine: 'yes', originals: 'yes' }), { level: '', composer: '', originals: 'yes', mine: 'yes' })
  const have = { originals: true, mine: true, fits: true }
  assert.equal(D.cleanFilter({ mine: 'yes', originals: 'yes' }, LEVELS, [], have).mine, 'yes')
  assert.ok(!D.cleanFilter({ mine: 'yes', level: 'Easy' }, LEVELS, [], have).mine)
  assert.ok(!('mine' in D.cleanFilter({ mine: 1, originals: true }, LEVELS, [], have)) && !('originals' in D.cleanFilter({ originals: 'yes' }, LEVELS, [], {})))
  assert.equal(D.filterCount({ mine: 'yes', originals: 'yes', level: 'Easy' }), 3)
  assert.equal(D.panelFilterCount({ mine: 'yes', originals: 'yes', fits: 'yes', era: 'Baroque' }), 1, 'the badge on Filter counts what is behind it')

  // ---- the real app code: order, old links, toggles ----
  const run = (saved) => {
    const disk = new Map(Object.entries(saved))
    const ctx = vm.createContext({ ...require('./renderer-copy.cjs'), store: { get: (k, d) => (disk.has(k) ? disk.get(k) : d), set: (k, v) => disk.set(k, v) }, LEVELS, recent: () => [], $: () => ({ value: '' }), searchTerm: '', renderLibrary() {}, ...D })
    ctx.canceled = 0
    ctx.songRequests = { cancel() { ctx.canceled++ } }
    vm.runInContext(cut("let searchChip = 'songs'", '// Every cover is generated') + cut('function sortSongs(', '// Level and composer filters') +
      cut("const FILTER_KEY = 'lumi.libfilter'", '// One group of filter chips') + `
      this.sort = (l) => sortSongs(l).map((s) => s.title).join(''); this.open = openSongsOn; this.toggle = toggleSongs; this.set = setFilter; this.clear = clearFilters
      this.state = () => ({ sortMode, searchChip, only: { ...onlySongs }, f: { ...libFilter } })`, Object.assign(ctx, { settings: {}, starsShown: (n) => n, bestFor: () => 0, STAR_SLOTS: 3 }))
    return { ctx, disk }
  }
  const fresh = run({}).ctx
  assert.equal(fresh.state().sortMode, 'level', 'easiest first from the start')
  assert.equal(fresh.sort([{ title: 'z', level: 'Easy' }, { title: 'm', imported: true }, { title: 'b', level: 'Easy' }, { title: 'y', level: 'Level 1' }]), 'ybzm')
  assert.equal(run({ 'lumi.libsort': 'title' }).ctx.state().sortMode, 'title', 'the order someone chose stays')
  assert.equal(run({ 'lumi.libsort': 'toString' }).ctx.state().sortMode, 'level')
  assert.match(app, /store\.set\(SORT_KEY, sortMode\)/)
  fresh.open('fav'); assert.deepEqual([fresh.state().searchChip, fresh.state().only.fav], ['songs', true], 'an old link to Favourites')
  fresh.open('lessons'); assert.deepEqual([fresh.state().searchChip, fresh.state().only.fav], ['lessons', false])
  fresh.open('constructor'); assert.equal(fresh.state().searchChip, 'songs')
  const { ctx, disk } = run({ 'lumi.libfilter': { level: 'Easy', composer: 'Bach' } })
  ctx.toggle('mine'); assert.deepEqual([ctx.state().f.mine, ctx.state().f.level, ctx.state().f.composer], ['yes', '', 'Bach'], 'My level replaces the one level, not the rest')
  assert.equal(disk.get('lumi.libfilter').mine, 'yes')
  ctx.set({ level: 'Advanced' }); assert.equal(ctx.state().f.mine, '')
  ctx.searchTerm = 'fur elise'
  ctx.toggle('fav'); ctx.toggle('originals'); ctx.clear()
  assert.ok(!Object.values(ctx.state().f).some(Boolean) && !ctx.state().only.fav, 'Clear filters clears every one')
  assert.equal(ctx.searchTerm, 'fur elise', 'Clear filters leaves the typed query in place')
  assert.equal(ctx.canceled, 5, 'each filter change cancels a stale open, including Favourites and Clear filters')

  // ---- the page ----
  for (const t of ['mine', 'fits', 'originals', 'fav', 'imported']) assert.match(html, new RegExp(`data-toggle="${t}"[^>]*aria-pressed="false"`))
  assert.equal((app.match(/tr\('No song here matches'\), searchTerm \?/g) || []).length, 2)
  assert.equal((app.match(/tr\('Turn off a filter to see more\.'\)/g) || []).length, 2)
  assert.match(cut('function libTile(', '// Sort:'), /<div class="tile-name">\$\{escapeHtml\(item\.title\)\}<\/div>\$\{songLockBadge\(item\)\}/, 'locked songs keep their lock, outside the title that is cut to fit')
  assert.ok(!/No songs match these filters/.test(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8')), 'the same words on every platform')
  console.log('test-songs-level: ok')
}
main().catch((e) => { console.error(e); process.exit(1) })
