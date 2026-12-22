import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

export const ROOT = fileURLToPath(new URL('../../', import.meta.url))
export const MANIFEST = 'asset-manifest.json'
const FORMAT = 1
const PREVIEW = 'preview-bootstrap.js'
const WORKER = 'service-worker.js'
const PWA = ['manifest.webmanifest', 'icons/piano-192.png', 'icons/piano-512.png', WORKER]
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const json = (value) => JSON.stringify(value, null, 2) + '\n'
const text = (p) => fs.readFile(p, 'utf8')
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0
export const licenses = [
  'LICENSE', 'BRANDING.md', 'THIRD_PARTY_NOTICES.md',
  'LICENSES/PartykeysProtocol-MIT.txt', 'LICENSES/ROLILearn4All-MIT.txt',
  'LICENSES/blocksd-ISC.txt', 'LICENSES/blocksd-dependencies.md',
  'LICENSES/mutopia-songs.md', 'LICENSES/piano-samples-CC-BY-3.0.txt',
  'LICENSES/piano-samples-upstream.txt', 'LICENSES/piano-samples.md'
]
const required = [
  'index.html', 'app.js', 'fx.js', 'style.css', 'audio.js', 'player.js',
  'course/index.js', 'songs/twinkle.xml', 'fonts/Outfit-latin.woff2',
  'vendor/opensheetmusicdisplay.min.js', 'vendor/transcribe.js',
  'models/basic-pitch/model.json', 'models/basic-pitch/group1-shard1of1.bin',
  'models/hand_landmarker.task', 'vendor/mediapipe/vision_bundle.mjs',
  'vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  'vendor/onnxruntime-web/ort.wasm.min.mjs',
  'vendor/onnxruntime-web/ort-wasm-simd-threaded.mjs',
  'vendor/onnxruntime-web/ort-wasm-simd-threaded.wasm', PREVIEW, ...licenses
]

export function safeRelative(name) {
  return typeof name === 'string' && /^[A-Za-z0-9_.\-/]+$/.test(name) &&
    name.split('/').every(p => p && p !== '.' && p !== '..' && !p.startsWith('.'))
}
export function packFor(name) {
  if (name.startsWith('models/basic-pitch/') || name === 'vendor/transcribe.js') return 'transcription'
  if (name.startsWith('vendor/mediapipe/') || name === 'models/hand_landmarker.task') return 'camera'
  if (name.startsWith('vendor/onnxruntime-web/')) return 'advanced-runtime'
  return 'core'
}
function allowedRuntime(name) {
  return safeRelative(name) && !/(^|\/)(maintenance[^/]*|package\.json|test[^/]*)(\/|$)/i.test(name) &&
    !/\.(cjs|onnx|ckpt|exe|dll|dylib|so)$/i.test(name) &&
    (/\.(html|js|mjs|css|xml|mid|mp3|woff2|json|wasm|task|bin|txt)$/i.test(name) ||
      /(^|\/)LICENSE$/.test(name))
}
async function regular(root, relative) {
  if (!safeRelative(relative)) throw new Error('Unsafe path: ' + relative)
  let current = root
  // Check every component, including parent directories. No symlink escape.
  for (const part of relative.split('/')) {
    current = path.join(current, part)
    const info = await fs.lstat(current)
    if (info.isSymbolicLink()) throw new Error('Symlink not allowed: ' + relative)
  }
  if (!(await fs.lstat(current)).isFile()) throw new Error('Not a regular file: ' + relative)
  return current
}
async function listRegular(root, prefix = '') {
  const result = []
  for (const ent of await fs.readdir(path.join(root, prefix), { withFileTypes: true })) {
    const rel = prefix ? prefix + '/' + ent.name : ent.name
    if (!safeRelative(rel)) throw new Error('Unsafe artifact path: ' + rel)
    if (ent.isDirectory()) result.push(...await listRegular(root, rel))
    else if (ent.isFile()) result.push(rel)
    else throw new Error('Nonregular artifact: ' + rel)
  }
  return result.sort(order)
}
const entryFor = (name, bytes) => ({ path: name, size: bytes.length, sha256: digest(bytes), pack: packFor(name) })
const releaseId = (version, assets) => digest(json({ version, assets }))

// Conservative scan of literal local dependencies. The pinned inventory covers
// data-driven song names and vendor internals; future computed paths need tests.
async function validateReferences(directory, paths) {
  const names = new Set(paths)
  function check(from, ref) {
    if (/^(https?:|data:|blob:|mailto:|#)/.test(ref)) return
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), ref))
    if (!names.has(target)) throw new Error('Missing local dependency: ' + from + ' -> ' + target)
  }
  for (const name of paths) {
    if (name.startsWith('vendor/') || !/\.(html|css|js|mjs)$/.test(name)) continue
    const source = await text(path.join(directory, name))
    if (name.endsWith('.html')) {
      for (const m of source.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) check(name, m[1])
    } else if (name.endsWith('.css')) {
      for (const m of source.matchAll(/url\(\s*['"]?([^'"\s)]+\.(?:woff2|png|svg|jpg))['"]?\s*\)/gi)) check(name, m[1])
    } else {
      for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.{1,2}\/[^'"]+\.(?:js|mjs))['"]/g)) check(name, m[1])
    }
  }
  const model = JSON.parse(await text(path.join(directory, 'models/basic-pitch/model.json')))
  for (const group of model.weightsManifest) for (const ref of group.paths) check('models/basic-pitch/model.json', ref)
}
export async function validateArtifact(directory, expectedPaths = null) {
  if (!(await fs.lstat(directory)).isDirectory()) throw new Error('Not an artifact directory')
  const manifest = JSON.parse(await text(await regular(directory, MANIFEST)))
  if (manifest.format !== FORMAT || manifest.preview !== true ||
      typeof manifest.version !== 'string' || !Array.isArray(manifest.assets) ||
      !manifest.assets.length) throw new Error('Invalid preview manifest')
  const seen = new Set()
  const paths = []
  for (const asset of manifest.assets) {
    const name = asset.path
    if (!safeRelative(name) || name === MANIFEST || seen.has(name.toLowerCase()) ||
        !(allowedRuntime(name) || licenses.includes(name) || name === '_headers' || PWA.includes(name))) throw new Error('Invalid manifest path: ' + name)
    seen.add(name.toLowerCase())
    paths.push(name)
    const data = await fs.readFile(await regular(directory, name))
    const expected = entryFor(name, data)
    if (asset.size !== expected.size || asset.sha256 !== expected.sha256 || asset.pack !== expected.pack)
      throw new Error('Asset integrity mismatch: ' + name)
    if (name.endsWith('.wasm') && !data.subarray(0, 4).equals(Buffer.from([0, 97, 115, 109])))
      throw new Error('Invalid WASM: ' + name)
  }
  if (expectedPaths && json(paths) !== json([...expectedPaths].sort(order))) throw new Error('Artifact does not match the reviewed runtime inventory')
  if (paths.some((p, i) => i && order(paths[i - 1], p) >= 0)) throw new Error('Unsorted manifest')
  for (const name of [...required, '_headers']) if (!paths.includes(name)) throw new Error('Missing required asset: ' + name)
  const pwaFiles = PWA.filter(name => paths.includes(name))
  // Intact pre-P07 previews can still be replaced by a new build.
  if (pwaFiles.length && pwaFiles.length !== PWA.length) throw new Error('Incomplete offline preview')
  await validateReferences(directory, paths)
  if (manifest.release !== releaseId(manifest.version, manifest.assets)) throw new Error('Release ID mismatch')
  const actual = await listRegular(directory)
  if (json(actual) !== json([...paths, MANIFEST].sort(order))) throw new Error('Unlisted artifact files')
  return manifest
}

// All output paths are constrained to the checkout's dist/ subtree. Refuse
// symlinks at every existing ancestor, and never replace an unrelated folder.
export async function outputPath(root, relative) {
  if (!safeRelative(relative) || !relative.startsWith('dist/') || relative.split('/').length < 2)
    throw new Error('Output must be a directory below dist/')
  let current = root
  for (const part of relative.split('/').slice(0, -1)) {
    current = path.join(current, part)
    try { await fs.mkdir(current) } catch (e) { if (e.code !== 'EEXIST') throw e }
    if (!(await fs.lstat(current)).isDirectory()) throw new Error('Unsafe output parent: ' + current)
  }
  return path.join(root, relative)
}
export async function replaceArtifact(target, fill) {
  const parent = path.dirname(target)
  const lock = target + '.lock'
  await fs.mkdir(lock) // fail closed if another build/stage is active
  let stage, backup
  try {
    stage = await fs.mkdtemp(path.join(parent, '.web-stage-'))
    await fill(stage)
    await validateArtifact(stage)
    const exists = await fs.lstat(target).catch(e => { if (e.code === 'ENOENT') return null; throw e })
    if (exists) {
      if (!exists.isDirectory()) throw new Error('Unsafe destination: ' + target)
      await validateArtifact(target) // only replace an intact previous preview
      backup = path.join(lock, 'previous')
      await fs.rename(target, backup)
    }
    try { await fs.rename(stage, target); stage = null }
    catch (e) {
      if (backup) { await fs.rename(backup, target); backup = null }
      throw e
    }
    if (backup) { await fs.rm(backup, { recursive: true }); backup = null }
  } finally {
    if (stage) await fs.rm(stage, { recursive: true, force: true })
    // If rollback failed, preserve the old artifact for manual recovery.
    if (!backup) await fs.rmdir(lock)
  }
}
export async function expectedInventory(root = ROOT) {
  const runtime = JSON.parse(await text(path.join(root, 'port/web/runtime-files.json')))
  return [...runtime, ...licenses, PREVIEW, ...PWA, '_headers']
}
export async function build({ root = ROOT, output = 'dist/web' } = {}) {
  const target = await outputPath(root, output)
  const web = path.join(root, 'port/web')
  const runtime = JSON.parse(await text(path.join(web, 'runtime-files.json')))
  if (!Array.isArray(runtime) || new Set(runtime.map(n => String(n).toLowerCase())).size !== runtime.length ||
      !runtime.every(allowedRuntime)) throw new Error('Invalid runtime allowlist')
  const version = JSON.parse(await text(path.join(root, 'package.json'))).version
  const policy = JSON.parse(await text(path.join(web, 'policy.json')))
  // GitHub Pages cannot apply the generated response headers. Set CSP
  // before any script or style so the default same-origin rules still apply.
  const csp = policy['Content-Security-Policy'].split(';').map(rule => rule.trim())
    .filter(rule => !rule.startsWith('frame-ancestors ')).join('; ')
    .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const headers = '/*\n' + Object.entries(policy).map(([k, v]) => '  ' + k + ': ' + v).join('\n') + '\n'
  await replaceArtifact(target, async stage => {
    const assets = []
    async function add(name, bytes) {
      const dest = path.join(stage, name)
      await fs.mkdir(path.dirname(dest), { recursive: true })
      await fs.writeFile(dest, bytes, { flag: 'wx' })
      assets.push(entryFor(name, bytes))
    }
    for (const name of runtime) {
      let bytes = await fs.readFile(await regular(root, 'renderer/' + name))
      if (name === 'index.html') {
        const source = bytes.toString('utf8')
        const anchor = '<script src="fx.js"></script>'
        if (source.split(anchor).length !== 2) throw new Error('Preview entry anchor changed')
        const head = '</head>'
        const openingHead = '<head>'
        if (source.split(head).length !== 2 || source.split(openingHead).length !== 2) throw new Error('Preview head anchor changed')
        bytes = Buffer.from(source.replace(anchor, '<script src="' + PREVIEW + '"></script>\n' + anchor)
          .replace(openingHead, openingHead + '\n<meta http-equiv="Content-Security-Policy" content="' + csp + '">')
          .replace(head, '<link rel="manifest" href="manifest.webmanifest">\n' +
            '<link rel="apple-touch-icon" href="icons/piano-192.png">\n' + head))
      }
      // Native iOS bundles place notices one level above their page. The web
      // artifact keeps them inside its own scope, including /play/ deployments.
      if (name === 'info-dialogs.js') {
        const source = bytes.toString('utf8')
        if (!source.includes("'../THIRD_PARTY_NOTICES.md'") || !source.includes("'../LICENSES/"))
          throw new Error('Notice URL anchors changed')
        bytes = Buffer.from(source.replaceAll("'../THIRD_PARTY_NOTICES.md'", "'./THIRD_PARTY_NOTICES.md'")
          .replaceAll("'../LICENSES/", "'./LICENSES/"))
      }
      await add(name, bytes)
    }
    for (const name of licenses) await add(name, await fs.readFile(await regular(root, name)))
    await add(PREVIEW, await fs.readFile(await regular(root, 'port/web/' + PREVIEW)))
    await add('_headers', Buffer.from(headers))
    for (const name of PWA.filter(name => name !== WORKER)) {
      await add(name, await fs.readFile(await regular(web, 'site/' + name)))
    }
    const worker = await text(await regular(web, 'site/' + WORKER))
    const inventory = assets.filter(asset => asset.path !== '_headers').sort((a, b) => order(a.path, b.path))
    const packs = [...new Set(inventory.map(asset => asset.pack))].filter(pack => pack !== 'core')
    const packRevisions = Object.fromEntries(packs.map(pack => [
      pack, digest(json(inventory.filter(asset => asset.pack === pack)))
    ]))
    const offline = { release: digest(json({ worker, version, inventory, policy })), packRevisions, assets: inventory }
    const anchor = '/* OFFLINE_INVENTORY */ null'
    if (worker.split(anchor).length !== 2) throw new Error('Offline worker inventory anchor changed')
    await add(WORKER, Buffer.from(worker.replace(anchor, () => JSON.stringify(offline))))
    assets.sort((a, b) => order(a.path, b.path))
    const manifest = { format: FORMAT, preview: true, version, release: releaseId(version, assets), assets }
    await fs.writeFile(path.join(stage, MANIFEST), json(manifest), { flag: 'wx' })
  })
  return { directory: target, manifest: await validateArtifact(target, await expectedInventory(root)) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 2) throw new Error('Usage: npm run web:build')
    const { directory, manifest } = await build()
    console.log('Keylight web preview:', directory)
    console.log(manifest.assets.length + ' assets; release ' + manifest.release)
  } catch (e) { console.error(e.message); process.exitCode = 1 }
}
