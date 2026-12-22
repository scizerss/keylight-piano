import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import vm from 'node:vm'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { ROOT, build, validateArtifact, outputPath, expectedInventory, MANIFEST } from '../build.mjs'
import { stagePreview } from '../publish.mjs'

async function request(port, url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: url, method }, res => {
      const chunks = []
      res.on('data', d => chunks.push(d))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
      res.on('error', reject)
    })
    req.setTimeout(10000, () => req.destroy(new Error('HTTP timeout')))
    req.on('error', reject)
    req.end()
  })
}
async function startServer(root, base, directory) {
  const child = spawn('python3', [path.join(root, 'port/web/serve.py'), '--port', '0', '--base', base, '--directory', directory], { stdio: ['ignore','pipe','pipe'] })
  let output = ''
  let stderr = ''
  child.stderr.on('data', b => { stderr += b })
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('Server timeout: ' + stderr)) }, 15000)
    child.once('error', e => { clearTimeout(timer); reject(e) })
    child.once('exit', code => { clearTimeout(timer); reject(new Error('Server exit ' + code + ': ' + stderr)) })
    child.stdout.on('data', b => {
      output += b
      const match = /127\.0\.0\.1:(\d+)/.exec(output)
      if (match) { clearTimeout(timer); resolve(Number(match[1])) }
    })
  })
  return { port, async stop() { if (child.exitCode === null) { const done = once(child, 'exit'); child.kill(); await done } } }
}

test('P01 build, staging, inventory and HTTP contracts', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'keylight-web-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  for (const name of ['renderer', 'port/web', 'LICENSES']) await fs.cp(path.join(ROOT, name), path.join(root, name), { recursive: true })
  for (const name of ['package.json', 'LICENSE', 'BRANDING.md', 'THIRD_PARTY_NOTICES.md']) await fs.copyFile(path.join(ROOT, name), path.join(root, name))
  // These files must never reach the artifact, even though their extensions match.
  await fs.writeFile(path.join(root, 'renderer/private.js'), 'private test sentinel')
  await fs.mkdir(path.join(root, 'renderer/tools'))
  await fs.writeFile(path.join(root, 'renderer/tools/profile.json'), '{}')

  const first = await build({ root })
  const manifestBytes = await fs.readFile(path.join(first.directory, MANIFEST))
  await t.test('rebuild is deterministic and exact', async () => {
    const second = await build({ root })
    assert.deepEqual(second.manifest, first.manifest)
    assert.deepEqual(await fs.readFile(path.join(second.directory, MANIFEST)), manifestBytes)
    const names = second.manifest.assets.map(a => a.path)
    assert.deepEqual(names, (await expectedInventory(root)).sort())
    assert.equal(new Set(names).size, names.length)
    for (const name of ['private.js','tools/profile.json','preload.cjs','maintenance.html','maintenance.js','package.json','cover-models/encoder.onnx']) assert.ok(!names.includes(name), name)
    for (const name of ['LICENSE','THIRD_PARTY_NOTICES.md','LICENSES/mutopia-songs.md','vendor/onnxruntime-web/ThirdPartyNotices.txt']) assert.ok(names.includes(name))
    const html = await fs.readFile(path.join(second.directory,'index.html'),'utf8')
    assert.ok(html.indexOf('preview-bootstrap.js') < html.indexOf('fx.js'))
    assert.ok(html.indexOf('preview-bootstrap.js') >= 0)
    assert.equal(second.manifest.preview, true)
    const info = await fs.readFile(path.join(second.directory,'info-dialogs.js'),'utf8')
    assert.match(info, /'\.\/THIRD_PARTY_NOTICES\.md'/)
    assert.doesNotMatch(info, /'\.\.\/LICENSES\//)
  })

  await t.test('an offline release changes when its response policy changes', async () => {
    const source = path.join(root, 'port/web/policy.json')
    const original = await fs.readFile(source, 'utf8')
    const worker = manifest => manifest.assets.find(asset => asset.path === 'service-worker.js').sha256
    try {
      await fs.writeFile(source, original.replace('bluetooth=(self)', 'bluetooth=()'))
      const blocked = await build({ root, output: 'dist/policy-change' })
      assert.notEqual(worker(blocked.manifest), worker(first.manifest))
    } finally {
      await fs.writeFile(source, original)
    }
  })

  await t.test('static local references resolve inside the artifact', async () => {
    const paths = new Set(first.manifest.assets.map(a => a.path))
    function check(from, link) {
      if (!link.startsWith('.') && !/^[\w-]+\//.test(link) && /:|^#/.test(link)) return
      if (/^(https?:|data:|blob:|mailto:|#)/.test(link)) return
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), link))
      assert.ok(paths.has(target), from + ' -> ' + target)
    }
    for (const name of paths) {
      if (name.startsWith('vendor/')) continue
      if (!/\.(html|css|js|mjs)$/.test(name)) continue
      const source = await fs.readFile(path.join(first.directory, name),'utf8')
      if (name.endsWith('.html')) {
        for (const m of source.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) check(name,m[1])
      } else if (name.endsWith('.css')) {
        for (const m of source.matchAll(/url\(\s*['"]?([^'"\s)]+\.(?:woff2|png|svg|jpg))['"]?\s*\)/gi)) check(name,m[1])
      } else {
        for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.{1,2}\/[^'"]+\.(?:js|mjs))['"]/g)) check(name,m[1])
      }
    }
    // Model shard references are data, not JS imports.
    const model = JSON.parse(await fs.readFile(path.join(first.directory,'models/basic-pitch/model.json'),'utf8'))
    for (const group of model.weightsManifest) for (const p of group.paths) check('models/basic-pitch/model.json',p)
  })

  await t.test('preview strips demo/daemon params and marks the web host without changing browser APIs', async () => {
    const calls = []
    const navigator = { requestMIDIAccess() { throw new Error('must not run') } }
    const context = { navigator, location: { pathname: '/play/index.html' }, history: { replaceState: (...args) => calls.push(args) } }
    vm.runInNewContext(await fs.readFile(path.join(first.directory,'preview-bootstrap.js'),'utf8'), context)
    assert.equal(calls[0][2], '/play/index.html')
    assert.equal(context.__keylightWebPreview, true)
    assert.equal(typeof navigator.requestMIDIAccess, 'function')
  })

  await t.test('failed rebuild preserves verified prior output', async () => {
    const src = path.join(root,'renderer','songs','twinkle.xml')
    const content = await fs.readFile(src)
    await fs.unlink(src)
    await assert.rejects(build({ root }))
    assert.deepEqual(await fs.readFile(path.join(first.directory, MANIFEST)), manifestBytes)
    await fs.writeFile(src, content)
    await validateArtifact(first.directory)
    await fs.unlink(src)
    await fs.symlink(path.join(ROOT,'renderer/songs/twinkle.xml'), src)
    await assert.rejects(build({ root }), /Symlink/)
    await fs.unlink(src)
    await fs.writeFile(src, content)
    await validateArtifact(first.directory)
    const app = path.join(root,'renderer/app.js')
    const old = await fs.readFile(app)
    await fs.appendFile(app, "\nimport './not-in-inventory.js'\n")
    await assert.rejects(build({root}),/Missing local dependency/)
    await fs.writeFile(app,old)
    await validateArtifact(first.directory)
  })

  await t.test('unsafe output targets and accidental overwrites rejected', async () => {
    await assert.rejects(outputPath(root,'../external'))
    await assert.rejects(outputPath(root,'renderer'))
    await fs.mkdir(path.join(root,'dist/unrelated'))
    await fs.writeFile(path.join(root,'dist/unrelated/keep.txt'),'keep')
    await assert.rejects(build({ root, output:'dist/unrelated' }))
    assert.equal(await fs.readFile(path.join(root,'dist/unrelated/keep.txt'),'utf8'),'keep')
    await fs.symlink(path.join(root,'dist/unrelated'),path.join(root,'dist/link'))
    await assert.rejects(outputPath(root,'dist/link/nested'))
    await assert.rejects(stagePreview({ root, destination:'dist/web/child/nested' }), /Overlapping/)
    await assert.rejects(fs.stat(path.join(first.directory,'child')), /ENOENT/)
  })

  const staged = await stagePreview({ root })
  await t.test('staging verified, integrity mismatch prevents replacement', async () => {
    assert.deepEqual(await validateArtifact(staged),first.manifest)
    const asset = path.join(first.directory,'app.js')
    const bytes = await fs.readFile(asset)
    await fs.appendFile(asset,'\n// tampered')
    await assert.rejects(stagePreview({ root }), /integrity mismatch/)
    await fs.writeFile(asset,bytes)
    assert.deepEqual(await validateArtifact(staged),first.manifest)
    await fs.writeFile(path.join(first.directory,'unlisted.txt'),'not allowed')
    await assert.rejects(stagePreview({root}),/Unlisted/)
    await fs.unlink(path.join(first.directory,'unlisted.txt'))
  })

  for (const [base,directory] of [['/','dist/web'],['/play/','dist/pages/play']]) {
    await t.test('HTTP GET/HEAD, MIME and confinement at ' + base, async () => {
      const server = await startServer(root,base,directory)
      try {
        for (const [file,mime] of [
          ['','text/html'],['app.js','text/javascript'],['partykeys/partykeys-lights.mjs','text/javascript'],
          ['style.css','text/css'],['songs/twinkle.xml','application/xml'],
          ['web/bluetooth-midi.js','text/javascript'],['web/ble-midi-codec.js','text/javascript'],
          ['fonts/Outfit-latin.woff2','font/woff2'],['samples/salamander/A0.mp3','audio/mpeg'],
          ['vendor/onnxruntime-web/ort-wasm-simd-threaded.wasm','application/wasm'],
          ['models/basic-pitch/group1-shard1of1.bin','application/octet-stream'],
          ['models/hand_landmarker.task','application/octet-stream'],
          ['asset-manifest.json','application/json'],['manifest.webmanifest','application/manifest+json'],
          ['icons/piano-192.png','image/png'],['service-worker.js','text/javascript'],['LICENSE','text/plain'],['THIRD_PARTY_NOTICES.md','text/plain']
        ]) {
          const res = await request(server.port,base+file,'HEAD')
          assert.equal(res.status,200,file)
          assert.ok(res.headers['content-type'].startsWith(mime),file)
          assert.equal(res.headers['cross-origin-opener-policy'],'same-origin')
          assert.equal(res.headers['cross-origin-embedder-policy'],'require-corp')
          assert.ok(res.headers['content-security-policy'].includes("connect-src 'self'"))
          assert.ok(res.headers['permissions-policy'].includes('midi=(self)'))
          assert.ok(res.headers['permissions-policy'].includes('bluetooth=(self)'))
          assert.equal(res.body.length,0)
          assert.ok(Number(res.headers['content-length'])>0)
        }
        const page = await request(server.port,base)
        assert.match(page.body.toString(),/preview-bootstrap\.js/)
        assert.match(page.body.toString(), /rel="manifest" href="manifest.webmanifest"/)
        const pwa = JSON.parse((await request(server.port,base+'manifest.webmanifest')).body)
        const scope = new URL(base, 'https://example.test')
        assert.equal(new URL(pwa.start_url, scope).href, scope.href)
        assert.equal(new URL(pwa.scope, scope).href, scope.href)
        assert.equal(pwa.display, 'standalone')
        for (const icon of pwa.icons) {
          const png = (await request(server.port,base+icon.src)).body
          const [width,height] = icon.sizes.split('x').map(Number)
          assert.equal(png.readUInt32BE(16), width)
          assert.equal(png.readUInt32BE(20), height)
        }
        const wasm = await request(server.port,base+'vendor/onnxruntime-web/ort-wasm-simd-threaded.wasm')
        assert.equal(wasm.status,200)
        assert.deepEqual(wasm.body.subarray(0,4),Buffer.from([0,97,115,109]))
        for (const invalid of ['../package.json','%2e%2e/package.json','%2Fetc/passwd','%5cfoo','%00','%GG','missing.wasm','preload.cjs','maintenance.html','private.js','songs/','cover-models/encoder.onnx']) {
          assert.equal((await request(server.port,base+invalid)).status,404,invalid)
        }
        if (base !== '/') assert.equal((await request(server.port,'/app.js')).status,404)
        assert.equal((await request(server.port,'//app.js')).status,404)
      } finally { await server.stop() }
    })
  }
})
