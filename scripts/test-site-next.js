// The home page's facts, checked against the course and the Content Security Policy (site-next/_headers).
// The site has no build step, so the course path, the lesson count and Lesson 1's title on the page are read from the
// course data here and compared, never trusted.
// Also: no inline script or style (CSP has no unsafe-inline), every image / video / script the page names exists,
// the demo JS stays inside its budget with one observer and one frame loop, and the old claims that must stay off the home page stay off.
// The behaviour checks run the site's real ES modules against small hand-written browser fakes (scripts/site-next-fakes.js):
// one key owner between two visible demo bands, the shared song clock (play, pause, resume, seek, Wait), and reduced motion.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { installBrowserFakes } = require('./site-next-fakes')

// SITE_NEXT_DIR points the checks at a scratch copy of site-next/ (used to prove a check fails when the site is broken).
const site = process.env.SITE_NEXT_DIR || path.join(__dirname, '..', 'site-next')
// The site's modules are typeless .js ES modules; Node warns once per file while it detects that. Nothing to fix there.
const emitWarning = process.emitWarning
process.emitWarning = (warning, ...rest) => { if (!/Module type of file/.test(String(warning?.message ?? warning))) emitWarning.call(process, warning, ...rest) }
const read = (f) => fs.readFileSync(path.join(site, f), 'utf8')
const html = read('index.html')

;(async () => {
  const { COURSE } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'course', 'index.js')).href)
  const lessons = COURSE.levels.flatMap((l) => l.lessons)
  const first = lessons[0]
  const count = lessons.length
  let checks = 0
  // Checks run in order; the behaviour checks are async and share one set of mounted modules.
  let queue = Promise.resolve()
  const check = (name, fn) => { queue = queue.then(async () => { await fn(); checks++; console.log('ok  ' + name) }) }

  check('desktop downloads are pinned and only move together to a newer, complete GitHub release', async () => {
    const vm = require('node:vm')
    const { version } = require('../package.json')
    const repository = 'scizerss/keylight-piano'
    const base = 'https://github.com/' + repository + '/releases/download/'
    const paths = v => ['mac.dmg', 'win-x64-Setup.exe'].map(file => base + 'v' + v + '/Keylight-' + v + '-' + file)
    const pinned = ['mac', 'win'].map(os => html.match(new RegExp('href="([^"]+)" data-dl="' + os + '"'))?.[1])
    assert.deepEqual(pinned, paths(version))
    assert.ok(html.includes('id="dlVersion" data-version="' + version + '">Version ' + version + '<'))
    assert.ok(html.includes('"softwareVersion": "' + version + '"'))
    const newer = version.split('.').map((n, i) => Number(n) + (i === 1 ? 1 : 0)).join('.')
    const release = v => ({
      tag_name: 'v' + v,
      assets: paths(v).map(url => ({ name: url.split('/').pop(), browser_download_url: url, state: 'uploaded' }))
    })
    const run = async (data, expected = version) => {
      const label = { dataset: { version }, textContent: 'Version ' + version }
      const links = { mac: { href: pinned[0] }, win: { href: pinned[1] } }
      const document = {
        getElementById: id => id === 'dlVersion' ? label : null,
        querySelector: selector => links[selector.match(/^\[data-dl="(mac|win)"\]$/)?.[1]]
      }
      let requested
      const fetch = async url => {
        requested = url
        if (data instanceof Error) throw data
        return { ok: data !== 403, json: async () => data }
      }
      await vm.runInNewContext(read('main.js'), { document, AbortSignal, fetch })
      assert.equal(requested, 'https://api.github.com/repos/' + repository + '/releases/latest')
      assert.deepEqual([links.mac.href, links.win.href], paths(expected))
      assert.equal(label.textContent, 'Version ' + expected)
    }
    await run(release(newer), newer)
    await run(release('1.10.0'), Number(version.split('.')[1]) < 10 && version.startsWith('1.') ? '1.10.0' : version)
    for (const data of [new Error('offline'), 403, null, release('0.9.9'), release(version),
      { ...release(newer), draft: true }, { ...release(newer), prerelease: true },
      { ...release(newer), tag_name: 'v' + newer + '-beta' },
      { ...release(newer), assets: release(newer).assets.slice(0, 1) }]) await run(data)
    for (const change of [{ state: 'new' }, { name: 'Keylight-wrong-mac.dmg' },
      { browser_download_url: pinned[0] }, { browser_download_url: paths(newer)[0].replace('github.com', 'github.com.example') }]) {
      const data = release(newer)
      Object.assign(data.assets[0], change)
      await run(data)
    }
  })

  check('the course path and lesson count are the course\'s (static HTML, no build step)', () => {
    const clean = (t) => t.replaceAll('&amp;', '&')
    const coursePath = html.match(/<ol class="course-path"[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? ''
    const levels = [...coursePath.matchAll(/<li data-level="(\d+)" data-lesson="([^"]+)"><button type="button"( aria-current="step")?>([^<]+)<\/button><\/li>/g)]
    assert.deepEqual(levels.map(([, id, lesson, , title]) => [Number(id), clean(title), clean(lesson)]),
      COURSE.levels.map((level, i) => [i + 1, level.title, level.lessons[0].title]), 'course path matches renderer/course/index.js')
    assert.deepEqual(levels.filter(([, , , current]) => current).map(([, id]) => id), ['1'], 'only the initial level button is current')
    assert.ok(html.includes(`From your first C to two hands together, ${count} lessons.`), `course line says ${count}`)
    assert.deepEqual([...new Set([...html.matchAll(/\b(\d+) (?:short )?lessons?\b|lesson 1 of (\d+)/gi)].map((m) => m[1] || m[2]))], [String(count)], 'no other lesson count')
  })
  check('the game names Lesson 1 and its title', () => {
    assert.ok(html.includes(`From lesson 1, ${first.title}`), `From lesson 1, ${first.title}`)
    assert.ok(first.items.some((i) => /find every c/i.test(i.title || '')), 'Lesson 1 has the Find every C game')
  })
  check('no privacy band on the home page (the footer link stays)', () => {
    assert.ok(!/privacy-title|private-facts/.test(html), 'privacy band gone')
    assert.ok(html.includes('href="privacy.html"'), 'footer link')
    assert.ok(!/\.private\b|private-facts/.test(read('style.css')), 'dead .private CSS gone')
  })
  check('nothing about free, Level 1 or Premium for iPhone and iPad on the home page', () => {
    const iphoneCard = html.slice(html.indexOf('<h3>iPhone &amp; iPad</h3>'), html.indexOf('</article>', html.indexOf('<h3>iPhone &amp; iPad</h3>')))
    assert.match(iphoneCard, /Already using TestFlight\? Back up your songs/)
    assert.match(iphoneCard, /href="iphone\.html#moving-from-testflight"/)
    assert.doesNotMatch(html + read('iphone.html'), /testflight\.apple\.com\/join/i, 'do not recruit people to the unlocked beta')
    assert.match(iphoneCard, /Coming to the App Store\./)
    assert.ok(!/premium|level 1|free|in-app/i.test(iphoneCard), 'iPhone card is simple')
    assert.ok(!/premium/i.test(html), 'no Premium anywhere on the home page')
  })
  check('the broken recording video is gone, the mic copy is present tense', () => {
    assert.ok(!/import\.mp4|Watch an audio file become notes/.test(html), 'no import video')
    assert.ok(html.includes('Choose <b>Add a song</b>, then <b>Record</b>.'), 'present tense')
    assert.ok(!/Coming in the next/.test(html))
  })

  check('CSP: no inline script, style, style attribute or event handler on any page', () => {
    for (const f of fs.readdirSync(site).filter((n) => n.endsWith('.html'))) {
      const t = read(f)
      assert.ok(!/<style[\s>]/i.test(t), f + ' has a <style> block')
      assert.ok(!/\sstyle\s*=/i.test(t), f + ' has a style attribute')
      assert.ok(!/\son[a-z]+\s*=/i.test(t.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')), f + ' has an event handler attribute')
      for (const m of t.matchAll(/<script\b([^>]*)>/gi)) assert.ok(/\bsrc=|type="application\/ld\+json"/.test(m[1]), f + ' has an inline script')
    }
    const headers = read('_headers')
    assert.ok(!/unsafe-inline/.test(headers), '_headers has no unsafe-inline')
    assert.ok(/media-src 'self'/.test(headers), 'the example recording is served from self')
  })
  check('every local file the home page names exists', () => {
    const refs = new Set()
    for (const m of html.matchAll(/(?:src|srcset|poster|href)="([^"#?]+)"/g)) {
      const v = m[1]
      if (/^(https?:|mailto:|\/)/.test(v) || /^#/.test(v)) continue
      refs.add(v)
    }
    for (const r of refs) assert.ok(fs.existsSync(path.join(site, r)), 'missing ' + r)
    assert.ok(refs.has('audio/piano-example.m4a'), 'the example recording is used')
  })
  check('every local <img> has width and height that match its file (jpg, png, webp, any attribute order)', () => {
    const size = (file) => {
      const buf = fs.readFileSync(path.join(site, file))
      if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
      if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
        const kind = buf.toString('latin1', 12, 16)
        if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]
        if (kind === 'VP8L') { const bits = buf.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1] }
        if (kind === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1]
        throw new Error(file + ' is an unknown webp chunk ' + kind)
      }
      assert.ok(buf[0] === 0xff && buf[1] === 0xd8, file + ' is not a jpg, png or webp')
      let i = 2
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue }
        const marker = buf[i + 1]
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)]
        i += 2 + buf.readUInt16BE(i + 2)
      }
      throw new Error(file + ' has no size marker')
    }
    const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([a-z][a-z0-9:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3]]))
    let seen = 0
    for (const f of fs.readdirSync(site).filter((n) => n.endsWith('.html'))) {
      for (const tag of read(f).match(/<img\b[^>]*>/gi) || []) {
        const a = attrs(tag)
        if (!a.src || /^(https?:|data:|\/\/)/i.test(a.src)) continue
        seen++
        assert.ok(/^\d+$/.test(a.width || '') && /^\d+$/.test(a.height || ''), f + ': ' + a.src + ' needs numeric width and height')
        assert.deepEqual(size(a.src), [Number(a.width), Number(a.height)], f + ': ' + a.src + ' is ' + size(a.src).join('x'))
      }
    }
    assert.ok(seen >= 2, 'the page has local images to check')
    for (const m of html.matchAll(/<source\b[^>]*>/gi)) {
      const a = attrs(m[0]), img = /<img\b[^>]*>/i.exec(html.slice(m.index + m[0].length))
      if (!a.srcset || !img) continue
      const sizes = attrs(img[0])
      assert.deepEqual(size(a.srcset), [Number(sizes.width), Number(sizes.height)], a.srcset + ' matches its fallback <img>')
    }
  })
  check('the Apple TV room is a live canvas (no video), with the trademark line; the trailer is the only video', () => {
    const videos = [...html.matchAll(/<video\b[^>]*>/gi)]
    assert.equal(videos.length, 1, 'one <video> on the home page: the trailer')
    assert.match(videos[0][0], /class="trailer-video"/)
    assert.match(videos[0][0], /preload="none"/, 'the trailer downloads only when played')
    assert.match(html, /<canvas[^>]*id="tvRail"/)
    assert.match(read('tv-room.js'), /observe: false/, 'TV engine is driven by the shared loop')
    assert.ok(/Apple TV, AirPlay, iPhone and iPad are trademarks of Apple Inc\./.test(html), 'trademark line')
    const videoDir = path.join(site, 'video')
    const mp4s = fs.existsSync(videoDir) ? fs.readdirSync(videoDir).filter((f) => f.endsWith('.mp4')) : []
    assert.deepEqual(mp4s, ['keylight-trailer.mp4'], 'old mp4s archived; only the trailer remains')
    assert.ok(fs.statSync(path.join(videoDir, 'keylight-trailer.mp4')).size < 25 * 1024 * 1024, 'trailer fits the 25 MiB asset limit')
  })
  check('each table of contents entry points to exactly one section', () => {
    for (const file of fs.readdirSync(site).filter(f => f.endsWith('.html'))) {
      const source = read(file)
      const ids = [...source.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])
      assert.deepEqual(ids, [...new Set(ids)], file + ' duplicate id')
      for (const [, id] of source.matchAll(/\shref="#([^"]+)"/g)) {
        assert.ok(ids.includes(id), file + ' missing #' + id)
      }
    }
  })
  check('the optional keyboard promotion is disclosed, including the referral code and commission', () => {
    const policy = read('privacy.html')
    assert.match(policy, /affiliate link contains a fixed referral code/i)
    assert.match(policy, /commission/)
    assert.match(read('iphone.html'), /keyboard offer is an affiliate link/i)
    for (const name of ['index', 'guide', 'iphone', 'privacy']) {
      assert.doesNotMatch(read(name + '.html'), /\bno ads\b|\bad-free\b/i)
    }
    assert.match(read('iphone.html'), /New beta signups are closed/)
  })
  check('bug reports stay on the device until the user chooses email', () => {
    const report = read('report.js') + read('report-form.js')
    assert.equal(read('report.js'), fs.readFileSync(path.join(__dirname, '../renderer/bug-report.js'), 'utf8'))
    assert.ok(Buffer.byteLength(report) <= 12 * 1024, 'keep the report composer small')
    assert.doesNotMatch(report, /fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie/)
    const page = read('report.html')
    assert.match(page, /href="mailto:support@keylightpiano\.app"/, 'works without JavaScript')
    assert.match(page, /src="report-form\.js"/)
    assert.doesNotMatch(page, /<form|<script(?![^>]*\bsrc=)|\son\w+=|<style|style="/i)
    assert.match(read('_headers'), /form-action 'none'/)
    assert.match(read('community.html'), /href="https:\/\/discord\.gg\/[A-Za-z0-9]+"/)
    for (const name of ['index', 'iphone', 'guide', 'privacy']) {
      const source = read(name + '.html')
      assert.match(source, /href="report\.html"/)
      assert.match(source, /href="community\.html"/)
      assert.doesNotMatch(source, /discord\.gg/i)
    }
    for (const name of ['report', 'community']) assert.ok(read('sitemap.xml').includes('app/' + name + '</loc>'))
  })
  // Non-demo scripts include the support form, engine, stage, shell and offer.
  const NOT_DEMO = ['report.js', 'report-form.js', 'key-light-engine.js', 'stage.js', 'main.js', 'pk-offer.js']
  const siteJs = fs.readdirSync(site).filter((n) => n.endsWith('.js')).sort()
  const demoJs = siteJs.filter((n) => !NOT_DEMO.includes(n))
  // Budget raised from 40 KiB to 48 KiB for the Jam mini-demo (jam-demo.js + synth.js playDrum).
  check('JS budget: every site-next/*.js except the non-demo files, <= 48 KiB (jam-demo.js <= 4 KiB)', () => {
    assert.deepEqual(NOT_DEMO.filter((n) => !siteJs.includes(n)), [], 'the excluded files exist')
    assert.ok(demoJs.length >= 9, 'demo files found: ' + demoJs.join(', '))
    const bytes = demoJs.reduce((n, f) => n + Buffer.byteLength(read(f)), 0)
    assert.ok(bytes <= 48 * 1024, 'demo JS (' + demoJs.join(', ') + ') is ' + bytes + ' bytes')
    const jamBytes = Buffer.byteLength(read('jam-demo.js'))
    assert.ok(jamBytes <= 4 * 1024, 'jam-demo.js is ' + jamBytes + ' bytes (limit 4096)')
    assert.match(html, /<script type="module" src="stage\.js"><\/script>/)
    assert.match(html, /<script type="module" src="jam-demo\.js"><\/script>/)
  })
  check('studio section lists every real practice activity from renderer/practice/registry.js and the quiet note', async () => {
    const { ACTIVITIES } = await import(pathToFileURL(path.join(__dirname, '..', 'renderer', 'practice', 'registry.js')).href)
    const studio = html.slice(html.indexOf('id="studio"'), html.indexOf('</section>', html.indexOf('id="studio"')))
    assert.ok(studio.length > 0, '#studio section exists')
    const clean = (t) => t.replaceAll('&amp;', '&')
    const jamTitle = studio.match(/<h3 id="jamTitle">([^<]+)<\/h3>/)?.[1]
    const listTitles = [...studio.matchAll(/<h4>([^<]+)<\/h4>/g)].map((m) => clean(m[1]))
    assert.equal(jamTitle, 'Jam', 'Jam is the featured live demo')
    assert.deepEqual(new Set([jamTitle, ...listTitles]), new Set(ACTIVITIES.map((a) => a.title)), 'studio activities match registry.js')
    assert.ok(studio.includes('Find the Key, Read the Treble and Read the Bass'), 'Games names all three note games')
    assert.ok(studio.includes('Guided practice is built into every song.'), 'quiet note under the activity grid')
    assert.ok(!/—/.test(studio), 'no em dashes in studio copy')
  })
  check('one observer, one frame loop across all active JS (stage.js included); key lights never observe on their own', () => {
    const active = siteJs.filter((n) => n !== 'key-light-engine.js')
    const text = active.map((f) => [f, read(f)])
    const count = (re) => text.map(([f, t]) => [f, (t.match(re) || []).length]).filter(([, n]) => n)
    assert.deepEqual(count(/new IntersectionObserver/g), [['loop.js', 1]], 'one shared IntersectionObserver, in loop.js')
    assert.deepEqual(count(/requestAnimationFrame\(/g), [['loop.js', 1]], 'one rAF scheduler, in loop.js')
    let calls = 0
    for (const [f, t] of text) for (const m of t.matchAll(/createKeyLight\(/g)) {
      let depth = 0, end = m.index + m[0].length - 1
      for (; end < t.length; end++) { if (t[end] === '(') depth++; else if (t[end] === ')' && --depth === 0) break }
      calls++
      assert.match(t.slice(m.index, end), /observe:\s*false/, f + ' createKeyLight must pass observe: false (the shared loop drives it)')
    }
    assert.ok(calls >= 3, 'createKeyLight calls found: ' + calls)
    assert.match(read('loop.js'), /document\.hidden/)
    assert.match(read('loop.js'), /prefers-reduced-motion/)
  })
  check('the site engine is a byte copy of the app engine', () => {
    assert.deepEqual(fs.readFileSync(path.join(site, 'key-light-engine.js')), fs.readFileSync(path.join(__dirname, '..', 'renderer', 'key-light-engine.js')))
  })
  // ---- Behaviour: the site's real modules, run against the browser fakes. ----
  // tv-room.js, play.js, wait-course.js, jam-demo.js and stage.js mount on #tv, #findC, #handCard, #jam and #top; each registers a band on keys.js.
  const env = installBrowserFakes({ mounted: { '#tv': 1, '#findC': 1, '#handCard': 1, '#jam': 1, '.stage-foot': 1, '#recordingDemo': 1 } })
  // Extend FakeAudioContext in this test so synth.js playDrum (kick, snare, hat) runs and records hits separately from pitched notes.
  env.audioDrums = []
  {
    const proto = window.AudioContext.prototype
    const origOsc = proto.createOscillator, origFilter = proto.createBiquadFilter
    proto.sampleRate = 48000
    proto.createBuffer = (_ch, len) => ({ getChannelData: () => new Float32Array(len) })
    proto.createBiquadFilter = function () {
      const f = origFilter.call(this)
      f.frequency.setValueAtTime = (v) => { f.freq = v }
      return f
    }
    proto.createBufferSource = () => ({
      buffer: null,
      connect(f) {
        const idx = env.audioTones.indexOf(f.tone)
        if (idx >= 0) env.audioTones.splice(idx, 1)
        this.filter = f
        return f
      },
      start() { env.audioDrums.push(this.filter?.freq >= 5000 ? 'hat' : 'snare') },
      stop() {}
    })
    proto.createOscillator = function () {
      const o = origOsc.call(this)
      let kick = false
      o.frequency.setValueAtTime = (v) => { if (v === 140) kick = true }
      o.frequency.exponentialRampToValueAtTime = () => {}
      const origStart = o.start
      o.start = (...a) => { if (kick) env.audioDrums.push('kick'); return origStart.apply(o, a) }
      return o
    }
  }
  // Populate #jamBeats (4 bars x 4 beats) before jam-demo.js mounts, and wire hero IDs for stage.js.
  const jamRoot = () => env.roots.get('#jam')
  {
    const beats = env.document.querySelector('#jam').querySelector('#jamBeats')
    for (let bar = 0; bar < 4; bar++) {
      const span = env.document.createElement('span')
      for (let b = 0; b < 4; b++) span.append(env.document.createElement('i'))
      beats.append(span)
    }
  }
  const heroIds = {}
  {
    const top = env.document.createElement('section')
    top.parent = env.document
    const stageTry = env.document.createElement('div')
    top.append(stageTry)
    for (const id of ['stageCanvas', 'stageKeys', 'stageStatus', 'stageMode', 'stageRestart']) {
      heroIds[id] = env.document.createElement('div')
      stageTry.append(heroIds[id])
    }
    heroIds.top = top
    heroIds.try = stageTry
    env.document.getElementById = (id) => heroIds[id] ?? null
    globalThis.addEventListener = (...a) => window.addEventListener(...a)
  }
  const load = (f) => import(pathToFileURL(path.join(site, f)).href)
  const modules = (async () => {
    const tvRoom = await load('tv-room.js')
    await load('play.js')
    await load('wait-course.js')
    await load('jam-demo.js')
    await load('stage.js')
    const loop = await load('loop.js')
    return { createSongClock: tvRoom.createSongClock, motion: loop.motion }
  })()
  const tvRoot = () => env.roots.get('#tv')
  const part = (id) => tvRoot().querySelector('#tv' + id)
  const tvKeys = () => part('Keys').children
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  const scrubTime = () => Number(part('Scrub').value)
  const runFrames = (n) => { for (let i = 0; i < n; i++) if (!env.frame(16)) break }
  const show = () => {
    // Visible bands: a rect above the viewport top keeps the TV from auto-starting its hand-off.
    env.intersect(tvRoot().querySelector('.tv-room'), { boundingClientRect: { top: -50 } })
    env.intersect(env.roots.get('#findC'))
    env.intersect(env.roots.get('#handCard'))
  }
  const release = async () => {
    for (const root of [env.roots.get('#tv'), env.roots.get('#findC'), jamRoot(), heroIds.top]) {
      root.dispatchEvent({ type: 'pointerleave', pointerType: 'mouse' })
    }
    env.document.activeElement = env.document.body
    env.document.dispatchEvent({ type: 'focusout', target: env.document.body })
    await flush()
  }
  const pointerOver = (root) => root.dispatchEvent({ type: 'pointerenter', pointerType: 'mouse' })
  const tones = () => env.audioTones.map((t) => t.frequencies[0])

  check('the three demo bands mount on one shared observer, and the loop reads the reduced-motion query', async () => {
    const { motion } = await modules
    assert.equal(env.observerCount, 1, 'one IntersectionObserver for every band')
    assert.ok([...env.queries.keys()].includes('(prefers-reduced-motion: reduce)'), 'loop.js asks for prefers-reduced-motion')
    env.setReduced(true)
    assert.equal(motion.matches, true)
    env.setReduced(false)
    assert.equal(motion.matches, false)
    show()
  })

  check('Jam demo: muted before any gesture, Play/Stop toggles and resets playhead', async () => {
    await modules
    const jam = jamRoot(), play = jam.querySelector('#jamPlay'), head = jam.querySelector('#jamHead')
    env.intersect(jam)
    env.audioTones.length = 0; env.audioDrums.length = 0
    play.dispatchEvent({ type: 'click' })
    assert.equal(play.textContent, 'Stop')
    assert.equal(jam.hasAttribute('data-playing'), true)
    runFrames(40)
    assert.equal(env.audioTones.length, 0, 'muted before gesture: no pitched notes')
    assert.equal(env.audioDrums.length, 0, 'muted before gesture: no drums')
    assert.match(head.style.transform || '', /^translateX\([1-9]/, 'playhead moves while playing')
    play.dispatchEvent({ type: 'click' })
    assert.equal(play.textContent, 'Play')
    assert.equal(jam.hasAttribute('data-playing'), false)
    assert.equal(head.style.transform, 'translateX(0%)')
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
  })

  check('TV demo sound: silent before any gesture, audible after one pointerdown anywhere, with Wait off', async () => {
    await modules
    show()
    const scrub = part('Scrub'), rewind = () => { scrub.value = 0; scrub.dispatchEvent({ type: 'input' }) }
    const demo = () => { env.audioTones.length = 0; part('Play').dispatchEvent({ type: 'click' }); runFrames(150); part('Play').dispatchEvent({ type: 'click' }); return env.audioTones.length }
    assert.equal(part('Wait').getAttribute('aria-pressed') === 'true', false, 'Wait is off')
    rewind()
    assert.equal(demo(), 0, 'no gesture yet: the TV demo plays no sound')
    rewind()
    env.document.dispatchEvent({ type: 'pointerdown', isTrusted: true, target: env.document.body })
    assert.ok(demo() > 0, 'after one pointerdown the TV demo calls the synth as notes play')
    runFrames(5)
    rewind()
    env.audioTones.length = 0
  })

  check('Jam demo: audible after gesture, pauses offscreen and when hidden', async () => {
    await modules
    const jam = jamRoot(), play = jam.querySelector('#jamPlay'), head = jam.querySelector('#jamHead')
    env.intersect(jam)
    env.audioTones.length = 0; env.audioDrums.length = 0
    play.dispatchEvent({ type: 'click' })
    runFrames(50)
    assert.ok(env.audioDrums.includes('kick') && env.audioDrums.includes('snare') && env.audioDrums.includes('hat'), 'drums fire kick, snare and hat: ' + env.audioDrums.join(','))
    assert.ok(env.audioTones.length > 0, 'bass and chords fire pitched notes')
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
    const beforeOff = [env.audioDrums.length, env.audioTones.length, head.style.transform]
    runFrames(50)
    assert.deepEqual([env.audioDrums.length, env.audioTones.length, head.style.transform], beforeOff, 'offscreen pauses Jam')
    env.intersect(jam, { isIntersecting: true, intersectionRatio: 1 })
    env.document.hidden = true
    env.document.dispatchEvent({ type: 'visibilitychange' })
    const beforeHidden = [env.audioDrums.length, env.audioTones.length, head.style.transform]
    runFrames(50)
    assert.deepEqual([env.audioDrums.length, env.audioTones.length, head.style.transform], beforeHidden, 'hidden tab pauses Jam')
    env.document.hidden = false
    env.document.dispatchEvent({ type: 'visibilitychange' })
    play.dispatchEvent({ type: 'click' })
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
    env.audioTones.length = 0; env.audioDrums.length = 0
  })

  check('Jam layer toggles: Drums, Bass and Chords flip aria-pressed and mute their own audio', async () => {
    await modules
    const jam = jamRoot(), play = jam.querySelector('#jamPlay')
    const drums = jam.querySelector('#jamDrums'), bass = jam.querySelector('#jamBass'), chords = jam.querySelector('#jamChords')
    env.intersect(jam)
    const sample = () => {
      env.audioTones.length = 0; env.audioDrums.length = 0
      play.dispatchEvent({ type: 'click' })
      runFrames(60)
      play.dispatchEvent({ type: 'click' })
      return { drums: env.audioDrums.length, bass: tones().filter((f) => f < 160).length, chords: tones().filter((f) => f >= 160).length }
    }
    // Mute Drums only.
    drums.dispatchEvent({ type: 'click' })
    assert.equal(drums.getAttribute('aria-pressed'), 'false')
    const noDrums = sample()
    assert.equal(noDrums.drums, 0, 'Drums muted')
    assert.ok(noDrums.bass > 0 && noDrums.chords > 0, 'Bass and Chords still play')
    // Mute Bass too (only Chords left).
    bass.dispatchEvent({ type: 'click' })
    assert.equal(bass.getAttribute('aria-pressed'), 'false')
    const onlyChords = sample()
    assert.equal(onlyChords.drums, 0)
    assert.equal(onlyChords.bass, 0, 'Bass muted')
    assert.ok(onlyChords.chords > 0, 'Chords still play')
    // Mute Chords too (all layers off).
    chords.dispatchEvent({ type: 'click' })
    assert.equal(chords.getAttribute('aria-pressed'), 'false')
    const allOff = sample()
    assert.deepEqual(allOff, { drums: 0, bass: 0, chords: 0 }, 'all layers muted')
    // Restore all layers.
    for (const b of [drums, bass, chords]) { b.dispatchEvent({ type: 'click' }); assert.equal(b.getAttribute('aria-pressed'), 'true') }
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
    env.audioTones.length = 0; env.audioDrums.length = 0
  })

  check('Jam reduced motion: static lit step indicator replaces the moving playhead', async () => {
    await modules
    const jam = jamRoot(), play = jam.querySelector('#jamPlay'), head = jam.querySelector('#jamHead')
    const dots = jam.querySelector('#jamBeats').children.flatMap((bar) => bar.children)
    env.intersect(jam)
    env.setReduced(true)
    play.dispatchEvent({ type: 'click' })
    runFrames(45)
    assert.equal(head.style.transform, '', 'reduced motion: no moving playhead transform')
    assert.equal(dots.filter((d) => d.hasAttribute('data-now')).length, 1, 'reduced motion: exactly one static lit beat indicator')
    play.dispatchEvent({ type: 'click' })
    assert.equal(dots.filter((d) => d.hasAttribute('data-now')).length, 0, 'stopping clears the lit beat indicator')
    env.setReduced(false)
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
    env.audioTones.length = 0; env.audioDrums.length = 0
  })

  check('single key owner: hero A to K keys and Jam keys never both react', async () => {
    await modules
    const jam = jamRoot(), jamC4 = jam.querySelector('#jamKeys').children[0]
    const heroC4 = heroIds.stageKeys.children.find((b) => b.getAttribute('aria-label') === 'C4')
    assert.ok(jamC4 && heroC4, 'both hero and Jam mounted their C4 keys')
    env.intersect(heroIds.try)
    env.intersect(jam)
    await release()
    // Focus inside Jam while pointer hovers hero: only Jam reacts.
    jamC4.focus()
    pointerOver(heroIds.top)
    env.audioTones.length = 0
    env.document.dispatchEvent({ type: 'keydown', key: 'a', code: 'KeyA', isTrusted: true, repeat: false, defaultPrevented: false, target: env.document.body })
    assert.equal(env.audioTones.length, 1, 'focus in Jam: exactly one note plays')
    assert.equal(jamC4.hasAttribute('data-on'), true, 'Jam C4 lights up')
    assert.equal(heroC4.classList.contains('on'), false, 'hero C4 does not react')
    env.document.dispatchEvent({ type: 'keyup', key: 'a', code: 'KeyA', isTrusted: true, target: env.document.body })
    assert.equal(jamC4.hasAttribute('data-on'), false)
    await release()
    // Focus inside hero while pointer hovers Jam: only hero reacts.
    heroC4.focus()
    pointerOver(jam)
    env.audioTones.length = 0
    env.document.dispatchEvent({ type: 'keydown', key: 'a', code: 'KeyA', isTrusted: true, repeat: false, defaultPrevented: false, target: env.document.body })
    assert.equal(env.audioTones.length, 1, 'focus in hero: exactly one note plays')
    assert.equal(heroC4.classList.contains('on'), true, 'hero C4 lights up')
    assert.equal(jamC4.hasAttribute('data-on'), false, 'Jam C4 does not react')
    env.document.dispatchEvent({ type: 'keyup', key: 'a', code: 'KeyA', isTrusted: true, target: env.document.body })
    await release()
    env.intersect(heroIds.try, { isIntersecting: false, intersectionRatio: 0 })
    env.intersect(jam, { isIntersecting: false, intersectionRatio: 0 })
    env.audioTones.length = 0
  })

  check('one key owner: one A-K press makes exactly one note, on the focused band, never the hovered one', async () => {
    await modules
    show()
    const [tv, findC] = [tvRoot(), env.roots.get('#findC')]
    const C3 = 130.82, C4 = 261.63
    const press = (key) => { env.audioTones.length = 0; env.keydown(key); return tones().map((f) => Math.round(f * 100) / 100) }
    // Find the C asks for C3 first and the TV band plays C4, so the pitch says which band answered. Restart the game before each case.
    const again = () => findC.querySelector('#practiceAgain').dispatchEvent({ type: 'click' })
    // Focus is inside the Find-the-C band and the pointer rests on the TV band.
    again()
    findC.querySelector('#fcKeys').children[0].focus()
    pointerOver(tv)
    assert.deepEqual(press('a'), [C3], 'focused Find-the-C plays C3 once; the hovered TV plays nothing')
    assert.ok(findC.classList.contains('keys-active') && !tv.classList.contains('keys-active'), 'only the focused band is marked active')
    await release()
    // Swapped: focus inside the TV band, pointer on Find the C.
    again()
    tvKeys()[12].focus()
    pointerOver(findC)
    assert.deepEqual(press('a'), [C4], 'focused TV plays its C4 once; the hovered Find-the-C plays nothing')
    assert.ok(tv.classList.contains('keys-active') && !findC.classList.contains('keys-active'))
    await release()
    // Hover alone still owns the keys when nothing has focus.
    again()
    await release()
    pointerOver(findC)
    assert.deepEqual(press('a'), [C3], 'hover is the fallback when nothing is focused')
    await release()
    assert.deepEqual(press('a'), [], 'no focus and no hover: no band answers')
  })

  check('shared song clock: it advances, pause holds, resume continues, seek(10) is Bar 6 of 16', async () => {
    const { createSongClock } = await modules
    const clock = createSongClock()
    assert.deepEqual([clock.time, clock.playing, clock.bar], [0, false, 1])
    clock.step(1000)
    assert.equal(clock.time, 0, 'a stopped clock does not move')
    clock.play(true)
    for (let i = 0; i < 50; i++) clock.step(16)
    const moved = clock.time
    assert.ok(moved > 0.7 && moved < 0.9, 'advances with dt: ' + moved)
    clock.play(false)
    for (let i = 0; i < 50; i++) clock.step(16)
    assert.equal(clock.time, moved, 'pause holds the position')
    clock.play(true)
    clock.step(16)
    assert.ok(Math.abs(clock.time - moved - 0.016) < 1e-9, 'resume continues from the held position, not from 0')
    clock.seek(10)
    assert.equal(clock.time, 10)
    assert.equal(clock.bar, 6, 'seek(10) is bar 6')
    assert.equal(`Bar ${clock.bar} of 16`, 'Bar 6 of 16')
    clock.seek(1e6)
    assert.equal(clock.bar, 16, 'the last bar is 16')
    clock.seek(-5)
    assert.deepEqual([clock.time, clock.bar], [0, 1])
  })

  check('shared song clock: Wait holds on the next note until it is played', async () => {
    const { createSongClock } = await modules
    const clock = createSongClock()
    clock.setWait(true)
    clock.play(true)
    for (let i = 0; i < 400 && !clock.pending; i++) clock.step(16)
    const note = clock.pending
    assert.ok(note, 'the clock stops on a note')
    const held = clock.time
    assert.equal(held, note.at, 'the clock sits exactly on the note')
    for (let i = 0; i < 100; i++) assert.deepEqual(clock.step(16), [], 'nothing is struck while waiting')
    assert.equal(clock.time, held, 'time does not move while waiting')
    assert.equal(clock.press(note.pitch + 1), false, 'a wrong key does not release it')
    assert.equal(clock.pending, note)
    assert.equal(clock.press(note.pitch), true, 'the right key does')
    assert.equal(clock.pending, null)
    clock.step(200)
    assert.ok(clock.time > held || clock.pending !== note, 'the song carries on after the note is played')
    const free = createSongClock()
    free.play(true)
    for (let i = 0; i < 100; i++) free.step(16)
    assert.equal(free.pending, null, 'Wait off never holds')
    assert.ok(free.time > 1.5)
  })

  check('the TV band and the remote show the clock: both displays say Bar 6 of 16 after a seek to 10 s, and pause/resume hold the scrubber', async () => {
    await modules
    show()
    const scrub = part('Scrub')
    scrub.value = 10
    scrub.dispatchEvent({ type: 'input' })
    assert.equal(part('Bar').textContent, 'Bar 6 of 16', 'TV bar display')
    assert.equal(part('RemoteBar').textContent, 'Bar 6 of 16', 'remote bar display')
    assert.match(part('Live').textContent, /^Bar 6 of 16\./, 'the screen reader announcement')
    assert.equal(scrubTime(), 10)
    scrub.value = 0
    scrub.dispatchEvent({ type: 'input' })
    assert.equal(part('RemoteBar').textContent, 'Bar 1 of 16')
    const play = part('Play')
    play.dispatchEvent({ type: 'click' })
    assert.equal(play.textContent, 'Pause')
    runFrames(60)
    const moved = scrubTime()
    assert.ok(moved > 0.5, 'the scrubber advances while playing: ' + moved)
    play.dispatchEvent({ type: 'click' })
    assert.equal(play.textContent, 'Play')
    runFrames(60)
    assert.equal(scrubTime(), moved, 'pause holds the scrubber')
    play.dispatchEvent({ type: 'click' })
    runFrames(30)
    assert.ok(scrubTime() > moved, 'resume continues: ' + scrubTime())
    play.dispatchEvent({ type: 'click' })
    runFrames(5)
  })

  check('Wait in the TV band holds on the next note until its key is played', async () => {
    await modules
    show()
    const scrub = part('Scrub')
    scrub.value = 0
    scrub.dispatchEvent({ type: 'input' })
    part('Wait').dispatchEvent({ type: 'click' })
    assert.equal(part('Wait').getAttribute('aria-pressed'), 'true')
    part('Play').dispatchEvent({ type: 'click' })
    for (let i = 0; i < 200 && !part('Status').textContent; i++) runFrames(1)
    assert.match(part('Status').textContent, /^Waiting for /, 'the band announces the note it waits on')
    const held = scrubTime()
    runFrames(100)
    assert.equal(scrubTime(), held, 'the scrubber does not move while waiting')
    const target = tvKeys().find((button) => button.hasAttribute('data-target'))
    assert.ok(target, 'the awaited key is marked')
    target.dispatchEvent({ type: 'click' })
    assert.equal(part('Status').textContent, '', 'playing it clears the wait')
    for (let i = 0; i < 60; i++) runFrames(1)
    assert.ok(scrubTime() > held, 'the song carries on')
    part('Play').dispatchEvent({ type: 'click' })
    part('Wait').dispatchEvent({ type: 'click' })
    runFrames(5)
  })

  check('reduced motion is read where it is handled: stage, tv-room, wait-course, play, recording and jam-demo import the shared query and test it', () => {
    for (const f of ['stage.js', 'tv-room.js', 'wait-course.js', 'play.js', 'recording.js', 'jam-demo.js']) {
      const t = read(f)
      assert.match(t, /import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*'\.\/loop\.js'/, f + ' imports motion from loop.js')
      assert.match(t, /\bmotion\.matches\b/, f + ' branches on motion.matches')
    }
  })

  check('reduced motion, behaviour: no hand-off flight and no score or tally animation; the same actions animate without it', async () => {
    await modules
    show()
    const findC = env.roots.get('#findC')
    const note = (n) => findC.querySelector('#fcKeys').children.find((b) => Number(b.dataset.note) === n)
    const tally = findC.querySelector('#fcFound')
    findC.querySelector('#practiceAgain').dispatchEvent({ type: 'click' })
    assert.equal(tally.textContent, 0)
    // Control: motion allowed. The tally ticks over with an animation and Replay flies the picture to the remote.
    const before = env.animateCalls
    note(60).dispatchEvent({ type: 'click' })
    assert.equal(tally.textContent, 1)
    assert.ok(env.animateCalls > before, 'control: the tally animates when motion is allowed')
    const flight = env.animateCalls
    part('Replay').dispatchEvent({ type: 'click' })
    await flush()
    assert.ok(env.animateCalls > flight, 'control: the hand-off animates when motion is allowed')
    // Reduced.
    env.setReduced(true)
    await flush()
    assert.equal(tvRoot().querySelector('.tv-room').dataset.handoff, undefined, 'switching to reduced motion settles a hand-off')
    const still = env.animateCalls
    note(72).dispatchEvent({ type: 'click' })
    assert.equal(tally.textContent, 2)
    assert.equal(env.animateCalls, still, 'reduced motion: the tally changes without an animation')
    part('Replay').dispatchEvent({ type: 'click' })
    await flush()
    assert.equal(env.animateCalls, still, 'reduced motion: nothing calls element.animate')
    assert.equal(tvRoot().querySelector('.tv-room').dataset.handoff, undefined, 'reduced motion: no hand-off stage')
    env.setReduced(false)
    await flush()
  })
  check('the example recording matches its derived data (sha256, no decoder needed)', () => {
    const out = require('node:child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-recording-demo.js'), '--check']).toString()
    assert.match(out, /SHA-256 [0-9a-f]{64}/)
    const rec = JSON.parse(read('audio/piano-example.json'))
    assert.ok(rec.peaks.length > 0 && rec.onsets.length > 0, 'peaks and onsets present')
  })
  check('the recording rail lights G2 and B4 at a paused Full seek, then releases notes on media time', async () => {
    const root = document.querySelector('#recordingDemo')
    const canvas = root.querySelector('#recordingRail')
    const lit = []
    canvas.getContext = () => new Proxy(env.context, {
      get(context, property) {
        if (property === 'clearRect') return () => { lit.length = 0 }
        if (property === 'drawImage') return (...args) => {
          // The split engine blits a nonzero sprite row for each lit key face.
          const [, , rowTop, , rowHeight, x, , width] = args
          if (args.length === 9 && rowTop > 0) lit.push([Math.round((x + width / 2) / (canvas.clientWidth / 28) * 2), rowTop / rowHeight])
        }
        return context[property]
      }
    })
    const audio = root.querySelector('audio')
    Object.assign(audio, { paused: true, readyState: 1, currentTime: 0 })
    const easy = document.createElement('button')
    easy.dataset.level = 'easy'
    const full = document.createElement('button')
    full.dataset.level = 'full'
    const steps = Array.from({ length: 3 }, () => document.createElement('li'))
    root.querySelectorAll = (selector) => selector === '[data-level]' ? [easy, full] : steps
    const fetch = globalThis.fetch
    globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(read('audio/piano-example.json')) })
    try {
      await load('recording.js')
      await flush()
    } finally {
      globalThis.fetch = fetch
    }
    const seek = (value) => {
      const scrub = root.querySelector('input')
      scrub.value = value
      scrub.dispatchEvent({ type: 'input' })
    }
    seek(4.6)
    assert.deepEqual(lit, [[9, 1], [41, 2]], 'G2 is cobalt and B4 is amber')
    seek(2)
    assert.ok(lit.some(([key, row]) => key === 9 && row === 1), 'G2 holds for its 2.05-second duration')
    easy.dispatchEvent({ type: 'click' })
    seek(8.8)
    assert.deepEqual(lit, [[36, 2]], 'Easy F-sharp 4 uses the right hand')
    full.dispatchEvent({ type: 'click' })
    env.setReduced(true)
    seek(9.6)
    assert.deepEqual(lit, [], 'reduced-motion lights are off after the notes end')
    env.setReduced(false)
  })
  check('the footer credits the Salamander Grand Piano samples under CC BY 3.0', () => {
    const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'))
    assert.ok(footer, 'a footer exists')
    assert.match(footer, /<a href="https:\/\/archive\.org\/details\/SalamanderGrandPianoV3">Salamander Grand Piano<\/a>/, 'names and links the source')
    assert.match(footer, /Alexander Holm/, 'credits the author')
    assert.match(footer, /<a href="https:\/\/creativecommons\.org\/licenses\/by\/3\.0\/">CC BY 3\.0<\/a>/, 'links the licence')
    assert.match(footer, /pitch-shifted, trimmed and mixed/, 'states the changes')
  })
  check('every device frame screenshot has alt text; the page has one h1', () => {
    for (const m of html.matchAll(/<img\b[^>]*>/g)) assert.ok(/\balt="[^"]{8,}"/.test(m[0]), 'alt on ' + m[0].slice(0, 60))
    assert.equal((html.match(/<h1\b/g) || []).length, 1)
  })

  await queue
  console.log(`site-next: ${checks} checks passed`)
})().catch((e) => { console.error(e); process.exit(1) })
