// Both installers are pinned in the HTML. Switch the pair together, so a stale
// GitHub response or a half-uploaded release can't mislabel either download.
;(async function downloads() {
  const repository = 'scizerss/keylight-piano'
  const version = document.getElementById('dlVersion')
  const mac = document.querySelector('[data-dl="mac"]')
  const win = document.querySelector('[data-dl="win"]')
  if (!version || !mac || !win) return
  const current = version.dataset.version.split('.').map(Number)
  try {
    const res = await fetch('https://api.github.com/repos/' + repository + '/releases/latest', { signal: AbortSignal.timeout(6000) })
    if (!res.ok) return
    const release = await res.json()
    if (!release || release.draft || release.prerelease || !Array.isArray(release.assets)) return
    const tag = release.tag_name
    if (typeof tag !== 'string' || !/^v\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(tag)) return
    const next = tag.slice(1)
    const parts = next.split('.').map(Number)
    const changed = parts.findIndex((part, i) => part !== current[i])
    if (changed < 0 || parts[changed] < current[changed]) return

    const url = suffix => {
      const name = 'Keylight-' + next + suffix
      const href = 'https://github.com/' + repository + '/releases/download/' + tag + '/' + name
      return release.assets.some(a => a && a.name === name && a.browser_download_url === href && a.state === 'uploaded') ? href : null
    }
    const dmg = url('-mac.dmg')
    const setup = url('-win-x64-Setup.exe')
    if (!dmg || !setup) return
    mac.href = dmg
    win.href = setup
    version.textContent = 'Version ' + next
  } catch { /* The HTML still links to verified installers. */ }
})()
