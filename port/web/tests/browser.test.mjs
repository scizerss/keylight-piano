import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { build, ROOT } from '../build.mjs'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch {}
const chrome = process.env.KEYLIGHT_TEST_CHROMIUM || chromium?.executablePath()
const available = !!chromium && !!chrome && existsSync(chrome)

test('real Chromium: first gesture, Playground, blur cleanup, and offline restart', {
  skip: available ? false : 'Install Playwright and Chromium, or set KEYLIGHT_TEST_CHROMIUM to a working executable',
  timeout: 90000
}, async t => {
  const output = 'dist/web-browser-test-' + process.pid
  const artifact = await build({ output })
  t.after(() => rm(artifact.directory, { recursive: true, force: true }))
  const server = spawn('python3', ['port/web/serve.py','--directory',output,'--base','/play/','--port','0'], {cwd:ROOT, stdio:['ignore','pipe','pipe']})
  t.after(async () => { if (server.exitCode === null) { const done = once(server,'exit'); server.kill(); await done } })
  const port = await new Promise((resolve,reject) => {
    let buffer = ''
    const timer = setTimeout(() => reject(new Error('server timeout')),15000)
    server.once('error',e=>{clearTimeout(timer);reject(e)})
    server.stdout.on('data',b=>{buffer+=b;const m=/127\.0\.0\.1:(\d+)/.exec(buffer);if(m){clearTimeout(timer);resolve(Number(m[1]))}})
  })
  const origin = 'http://127.0.0.1:' + port
  const browser = await chromium.launch({ executablePath: chrome })
  t.after(() => browser.close())
  for (const viewport of [{width:1200,height:800},{width:390,height:844}]) {
    const page = await browser.newPage({viewport,deviceScaleFactor:viewport.width<500?2:1})
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
    await page.addInitScript(() => {
      localStorage.setItem('lumi.onboarded','true')
      localStorage.setItem('lumi.settings',JSON.stringify({instrument:'grand',kbChoice:'screen'}))
    })
    await page.goto(origin+'/play/')
    await page.locator('#webSound').waitFor({state:'visible'})
    const audio = () => page.evaluate(async () => {
      const mod = await import('/play/audio.js')
      return {state:mod.audioContext()?.state || 'none',voices:mod.activeVoiceCount()}
    })
    assert.equal((await audio()).state,'none','audio context not created at boot')
    await page.locator('#webSound').click()
    await page.waitForFunction(async()=> (await import('/play/audio.js')).audioContext()?.state==='running')
    await page.locator('#nav [data-screen="practice"]').click()
    await page.getByRole('button',{name:'Open Playground'}).click()
    await page.locator('body[data-screen="play"]').waitFor()
    await page.keyboard.down('a')
    await page.waitForFunction(async()=> (await import('/play/audio.js')).activeVoiceCount()===1)
    await page.keyboard.down('s')
    await page.waitForFunction(async()=> (await import('/play/audio.js')).activeVoiceCount()===2)
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.waitForFunction(async()=> (await import('/play/audio.js')).activeVoiceCount()===0)
    await page.keyboard.up('a'); await page.keyboard.up('s')
    if (viewport.width === 1200) {
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      await page.locator('#nav [data-screen="settings"]').click()
      const status = page.locator('#webOfflineStatus')
      await page.waitForFunction(element => element.textContent.startsWith('Ready offline'), await status.elementHandle())
      await page.getByRole('button', { name: 'Download Basic Pitch transcription' }).click()
      await page.getByRole('button', { name: 'Remove Basic Pitch transcription' }).waitFor()
      await page.evaluate(() => localStorage.setItem('lumi.p07-test', 'retained'))
      await page.context().setOffline(true)
      await page.reload()
      await page.locator('#nav [data-screen="settings"]').click()
      await page.getByRole('button', { name: 'Remove Basic Pitch transcription' }).click()
      await page.getByRole('button', { name: 'Download Basic Pitch transcription' }).waitFor()
      assert.equal(await page.evaluate(() => localStorage.getItem('lumi.p07-test')), 'retained')
      const fetched = await page.evaluate(async () => {
        return Promise.all(['songs/twinkle.xml', 'samples/salamander/A0.mp3', 'LICENSE',
          'models/basic-pitch/model.json'].map(async path => (await fetch(path)).status))
      })
      assert.deepEqual(fetched, [200, 200, 200, 503])
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
})
