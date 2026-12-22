import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { createAudioUnlock, createNoteOwners, noteOffset } from '../../../renderer/web/lifecycle.js'
import { Player } from '../../../renderer/player.js'
import { emptyProgress, recordItemResult } from '../../../renderer/course/course-engine.js'
import { recordResult, parseStats } from '../../../renderer/practice/registry.js'
import { loadPiano } from '../../../renderer/sampler.js'

const flush = () => new Promise(resolve => setImmediate(resolve))
test('one audio context, trusted activation, retry after rejection, one sample prime', async () => {
  const reports = [], events = []
  let creates = 0, resumes = 0, primes = 0
  const ctx = {
    state: 'suspended',
    addEventListener: (type, fn) => events.push(fn),
    resume() {
      resumes++
      if (resumes === 1) return Promise.reject(new Error('autoplay blocked'))
      this.state = 'running'
      events.forEach(fn => fn())
      return Promise.resolve()
    }
  }
  const audio = createAudioUnlock({ create: () => { creates++; return ctx }, report: state => reports.push(state), ready: () => primes++ })
  audio.sync()
  assert.equal(reports.at(-1), 'locked')
  assert.equal(audio.activate({ type: 'click', isTrusted: false }), false)
  assert.equal(audio.activate({ type: 'keydown', isTrusted: true, ctrlKey: true }), false)
  assert.equal(creates, 0)
  audio.activate({ type: 'pointerdown', isTrusted: true })
  assert.equal(resumes, 1, 'resume called synchronously in gesture')
  await flush()
  assert.equal(reports.at(-1), 'locked')
  audio.activate({ type: 'click', isTrusted: true })
  await flush()
  assert.equal(reports.at(-1), 'running')
  assert.equal(primes, 1)
  ctx.state = 'interrupted'; events.forEach(fn => fn())
  assert.equal(reports.at(-1), 'locked')
  audio.activate({ type: 'keydown', key: 'a', isTrusted: true })
  await flush()
  assert.equal(reports.at(-1), 'running')
  assert.equal(creates, 1)
  assert.equal(primes, 1)
})
test('chords, duplicate pitch owners, glissando, release after octave change, cancellation', () => {
  const calls = []
  const input = createNoteOwners(p => calls.push(['on', p]), p => calls.push(['off', p]))
  input.press('pointer:1', 60)
  input.press('pointer:2', 64)
  input.press('key:KeyA', 60)
  input.press('key:KeyA', 60)
  input.release('pointer:1')
  input.press('pointer:2', 67)
  input.release('key:KeyA')
  input.clear()
  input.clear()
  assert.deepEqual(calls, [['on',60],['on',64],['off',64],['on',67],['off',60],['off',67]])
  assert.equal(input.has('key:KeyA'), false)
})
test('keyboard notes ignore text fields, modifiers, IME, repeat and unmapped shortcuts', () => {
  assert.equal(noteOffset({ code: 'KeyA', target: { tagName: 'BUTTON' } }), 0)
  assert.equal(noteOffset({ code: 'KeyW' }), 1)
  for (const extra of [{repeat:true}, {ctrlKey:true}, {altKey:true}, {metaKey:true}, {isComposing:true},
    {target:{tagName:'INPUT'}}, {target:{tagName:'TEXTAREA'}}, {target:{isContentEditable:true}}]) {
    assert.equal(noteOffset({ code:'KeyA', ...extra }), null)
  }
  for (const code of ['Space','Escape','Digit1','KeyZ','KeyX','toString']) assert.equal(noteOffset({ code }), null)
})
test('actual screen coordinate mapping works at desktop and narrow/high-DPR scales', async () => {
  const src = await readFile(new URL('../../../renderer/app.js', import.meta.url), 'utf8')
  const body = src.slice(src.indexOf('function stageKeyAt('), src.indexOf('function stageRelease('))
  for (const [width, height, dpr] of [[1200,600,1],[360,240,3],[768,500,2]]) {
    let got
    const canvas = { width: 1000*dpr, height: 500*dpr, getBoundingClientRect: () => ({left:10,top:20,width,height}) }
    const context = vm.createContext({ screen:'play',canvas,stageDpr:dpr,keyboardGeometry:{ keys:[{pitch:60}],keyAt:(x,y)=>{got=[x,y];return y>400?0:-1} } })
    vm.runInContext(body,context)
    assert.equal(context.stageKeyAt({clientX:10+width*.25,clientY:20+height*.9}),60)
    assert.ok(Math.abs(got[0]-250)<1e-8 && Math.abs(got[1]-450)<1e-8)
    assert.equal(context.stageKeyAt({clientX:10,clientY:20}),null)
  }
})
test('real Player Wait progression accepts mixed simulated screen and PC notes and records results', () => {
  const ctx = { currentTime: 0, outputLatency: 0 }
  let result
  const p = new Player({ getCtx: () => ctx, onFinish: s => { result = s } })
  p.load({ title:'Fixture',tempo:120,duration:1,notes:[
    {pitch:60,start:0,dur:.25,hand:'right',vel:90},
    {pitch:62,start:.5,dur:.25,hand:'right',vel:90}
  ]}, 60)
  p.setCountIn(0); p.setAdvancement('pauseAndSnap'); p.setMode('PRACTISE')
  p.play(); p.tick()
  const inputs = createNoteOwners(pitch => p.noteOn(pitch), () => {})
  inputs.press('pointer:1',60); inputs.release('pointer:1')
  ctx.currentTime = .6; p.tick()
  inputs.press('key:KeyS',62); inputs.clear()
  ctx.currentTime = 2; p.tick()
  assert.ok(result, 'song completed')
  assert.equal(result.totalNotesHit,2)
  const course = recordItemResult(emptyProgress(),'lesson','item',{accuracy:result.overallAccuracy,stars:result.starRating,seconds:2})
  assert.equal(JSON.parse(JSON.stringify(course)).lessons.lesson.item.tries,1)
  assert.equal(course.lessons.lesson.item.accuracy,1)
  const practice = recordResult(parseStats(null),'echo',1,{accuracy:result.overallAccuracy},123)
  assert.equal(JSON.parse(JSON.stringify(practice)).items.echo.plays,1)
  assert.equal(practice.items.echo.best['1'],1)
})
test('sample fetch failure resolves unavailable, retry loads real decoded metadata', async () => {
  const old = globalThis.fetch
  try {
    const ctx = { decodeAudioData: async () => ({numberOfChannels:1,getChannelData:()=>new Float32Array([.5])}) }
    globalThis.fetch = async () => { throw new Error('offline') }
    assert.equal((await loadPiano(ctx)).state,'unavailable')
    globalThis.fetch = async () => ({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)})
    const ready = await loadPiano(ctx)
    assert.equal(ready.state,'ready')
    assert.equal(ready.loaded,ready.total)
  } finally { globalThis.fetch = old }
})
