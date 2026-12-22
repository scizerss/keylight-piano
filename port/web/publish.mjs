// Local staging only. No network calls, site changes, or deployment.
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT, MANIFEST, outputPath, replaceArtifact, validateArtifact, expectedInventory } from './build.mjs'

export async function stagePreview({ root = ROOT, source = 'dist/web', destination = 'dist/pages/play' } = {}) {
  // Check before creating any directories: nested destination parents inside
  // a previous artifact would otherwise mutate that artifact.
  const src = path.resolve(root, source), dest = path.resolve(root, destination)
  if (src === dest || src.startsWith(dest + path.sep) || dest.startsWith(src + path.sep)) throw new Error('Overlapping staging paths')
  const from = await outputPath(root, source)
  const to = await outputPath(root, destination)
  const manifest = await validateArtifact(from, await expectedInventory(root))
  await replaceArtifact(to, async stage => {
    for (const name of [...manifest.assets.map(a => a.path), MANIFEST]) {
      const dest = path.join(stage, name)
      await fs.mkdir(path.dirname(dest), { recursive: true })
      await fs.copyFile(path.join(from, name), dest)
    }
  })
  return to
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.length !== 2) throw new Error('Usage: npm run web:stage')
    console.log('Local preview staged (not published):', await stagePreview())
  } catch (e) { console.error(e.message); process.exitCode = 1 }
}
