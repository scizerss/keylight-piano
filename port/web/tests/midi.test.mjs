import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWebMidi, validChannelMessage, midiMetadata } from '../../../renderer/web/midi.js'

const trusted = { isTrusted: true }
const deferred = () => { let resolve, reject; const promise = new Promise((r,j)=>{resolve=r;reject=j}); return {promise,resolve,reject} }
const tick = () => new Promise(r=>setTimeout(r,0))
function locks() {
  let busy=false
  return { async request(name, options, cb) {
    assert.equal(options.ifAvailable,true)
    if(busy) return cb(null)
    busy=true
    try { return await cb({name}) } finally {busy=false}
  } }
}
function port(id, type='input') {
  return { id,type,name:id,state:'connected',connection:'closed',opened:0,closed:0,sent:[],cleared:0,
    async open(){this.opened++;this.connection='open';return this},
    async close(){this.closed++;this.connection='closed';return this},
    send(data,timestamp){this.sent.push([Array.from(data),timestamp])},
    clear(){this.cleared++} }
}
function access(ins=[],outs=[],sysexEnabled=false) {
  return {inputs:new Map(ins.map(p=>[p.id,p])),outputs:new Map(outs.map(p=>[p.id,p])),sysexEnabled,onstatechange:null}
}
function setup(a, options={}) {
  const requests=[]
  const nav={locks:locks(),requestMIDIAccess:async o=>{requests.push(o);return a}}
  const controller=createWebMidi({navigator:nav,secure:true,visible:()=>true,...options})
  return {controller,nav,requests}
}
test('trusted Connect only; SysEx denial falls back, input selected independently, no auto output',async()=>{
  const i=port('keyboard'),o=port('instrument','output'),a=access([i],[o])
  const {controller:c,nav,requests}=setup(a)
  nav.requestMIDIAccess=async opt=>{requests.push(opt);if(opt.sysex)throw new Error('denied');return a}
  assert.equal(await c.connect({isTrusted:false}),false)
  assert.deepEqual(requests,[])
  assert.equal(await c.connect(trusted),true)
  assert.deepEqual(requests,[{sysex:true},{sysex:false}])
  assert.equal(c.snapshot().input,i);assert.equal(c.snapshot().sysex,false)
  assert.equal(c.accepts(i),true);assert.equal(o.opened,0)
  assert.equal(c.send([0x90,60,100]),false)
  c.disconnect();await tick()
  assert.equal(i.connection,'closed');assert.equal(c.accepts(i),false)
})
test('unsupported, insecure, missing locks, total denial and second tab fail closed',async()=>{
  for(const n of [{}, {requestMIDIAccess:async()=>{throw Error('should not prompt')}}]) {
    const c=createWebMidi({navigator:n,secure:true})
    assert.equal(await c.connect(trusted),false);assert.equal(c.snapshot().state,'error')
  }
  const a=access(), l=locks(), nav={locks:l,requestMIDIAccess:async()=>a}
  const one=createWebMidi({navigator:nav,secure:true}), two=createWebMidi({navigator:nav,secure:true})
  assert.equal(await one.connect(trusted),true)
  assert.equal(await two.connect(trusted),false);assert.match(two.snapshot().message,/another/)
  one.disconnect();await tick()
  assert.equal(await two.connect(trusted),true);two.disconnect();await tick()
  const denied=createWebMidi({navigator:{locks:l,requestMIDIAccess:async()=>{throw Error('denied')}},secure:true})
  assert.equal(await denied.connect(trusted),false);assert.match(denied.snapshot().message,/permission/)
  const insecure=createWebMidi({navigator:nav,secure:false});assert.equal(await insecure.connect(trusted),false)
})
test('explicit output selection, busy/reserved rejection, timestamp, panic on only used channels',async()=>{
  const i=port('in'),o=port('out','output'),blocked=port('lights','output'),busy=port('busy','output')
  busy.open=async()=>{throw Error('busy')}
  const {controller:c}=setup(access([i],[o,blocked,busy],true),{allowOutput:p=>p!==blocked})
  await c.connect(trusted)
  assert.equal(await c.selectOutput('lights'),false);assert.equal(blocked.opened,0)
  assert.equal(await c.selectOutput('busy'),false);assert.match(c.snapshot().outputError,/busy/)
  assert.equal(await c.selectOutput('out'),true)
  assert.equal(c.send([0x92,60,90],1000),true)
  assert.deepEqual(o.sent[0],[[0x92,60,90],1000])
  c.send([0xb2,64,127]);c.disconnect();await tick()
  assert.deepEqual(o.sent.slice(-4).map(v=>v[0]),[[0xb2,64,0],[0xb2,123,0],[0xb2,120,0],[0xe2,0,64]])
  assert.equal(o.cleared,1);assert.equal(o.connection,'closed')
  assert.equal(c.send([0x92,60,90]),false)
})
test('multi-input, hotplug with changed IDs, no automatic rebinding or replay',async()=>{
  const i=port('old'),j=port('other'),o=port('out','output'),a=access([i,j],[o])
  const {controller:c}=setup(a)
  await c.connect(trusted);assert.equal(c.snapshot().input,null)
  await c.selectInput(i.id);await c.selectOutput(o.id);c.send([0x90,60,90])
  i.state='disconnected';a.inputs.delete(i.id);a.onstatechange()
  assert.equal(c.snapshot().input,null);assert.equal(c.snapshot().output,null)
  const fresh=port('new');a.inputs.set(fresh.id,fresh);a.onstatechange()
  assert.equal(fresh.opened,0);assert.equal(c.send([0x90,62,100]),false)
  assert.equal(await c.selectInput(fresh.id),true)
  assert.equal(c.accepts(fresh),true);assert.equal(c.accepts(i),false);c.disconnect()
})
test('visibility and stale permission/open resolution never attach or route',async()=>{
  const i=port('in'),a=access([i]),p=deferred()
  let visible=true
  const {controller:c,nav}=setup(a,{visible:()=>visible})
  nav.requestMIDIAccess=()=>p.promise
  const pending=c.connect(trusted);await tick();visible=false;c.disconnect()
  p.resolve(a);assert.equal(await pending,false);assert.equal(a.onstatechange,null);assert.equal(i.opened,0)
  visible=true;await tick();nav.requestMIDIAccess=async()=>a
  const opened=deferred();i.open=()=>opened.promise
  const connecting=c.connect(trusted);await tick()
  visible=false;c.disconnect();opened.resolve(i);await connecting;await tick()
  assert.equal(c.snapshot().input,null);assert.equal(c.accepts(i),false);assert.ok(i.closed>0)
})
test('messages: note-on/off, velocity zero, sustain, MPE, malformed and SysEx rejected',()=>{
  for(const m of [[0x90,60,0],[0x80,60,10],[0xb1,64,127],[0xe2,0,64],[0xd2,50],[0xa3,60,100]]) assert.equal(validChannelMessage(m),true)
  for(const m of [[],[0xf0,1,0xf7],[0x90,60],[0x90,128,0],[0xc0,4,0],[0x90,1.2,0]]) assert.equal(validChannelMessage(m),false)
  const meta=midiMetadata(access([port('a')],[port('b','output')],true))
  assert.equal(meta.sysexEnabled,true);assert.equal(meta.inputs.get('a').open,undefined);assert.equal(meta.outputs.get('b').send,undefined)
})
test('input channel selection preserves full MPE mode by default',async()=>{
  const i=port('in'),{controller:c}=setup(access([i]))
  await c.connect(trusted)
  assert.equal(c.accepts(i,[0x92,60,90]),true)
  c.setChannel(2)
  assert.equal(c.accepts(i,[0x92,60,90]),true)
  assert.equal(c.accepts(i,[0x93,60,90]),false)
  assert.equal(c.accepts(i,[0xf0,1,0xf7]),false)
  c.setChannel(null)
  assert.equal(c.accepts(i,[0xe3,0,64]),true)
  c.disconnect()
})
test('timed-out output never sends and is closed when delayed open finally resolves',async()=>{
  const o=port('late','output'), d=deferred()
  o.open=()=>d.promise
  const {controller:c}=setup(access([],[o]),{timeout:10})
  await c.connect(trusted)
  assert.equal(await c.selectOutput(o.id),false)
  assert.match(c.snapshot().outputError,/time/)
  assert.equal(c.send([0x90,60,100]),false)
  assert.equal(await c.selectOutput(o.id),false)
  assert.match(c.snapshot().outputError,/settling/)
  d.resolve(o);await tick()
  assert.equal(o.closed,1)
  assert.deepEqual(o.sent,[])
  c.disconnect()
})
test('lighting lease is explicit, exclusive against performance output, and cleared before unlock/close',async()=>{
  const i=port('in'),o=port('out','output'),a=access([i],[o],true)
  const {controller:c}=setup(a)
  await c.connect(trusted)
  let starts=0,stops=0
  const handlers={allow:()=>true,start:p=>{assert.equal(p.connection,'open');starts++},stop:()=>{assert.equal(o.connection,'open');stops++}}
  assert.equal(await c.claimLights(o.id,{isTrusted:false},handlers),false)
  assert.equal(await c.selectOutput(o.id),true)
  assert.equal(await c.claimLights(o.id,trusted,handlers),false)
  await c.selectOutput('')
  assert.equal(await c.claimLights(o.id,trusted,handlers),true)
  assert.equal(c.snapshot().lightOutput,o);assert.equal(c.acceptsLightReply(i),true)
  assert.equal(await c.selectOutput(o.id),false)
  assert.equal(c.send([0x90,60,100]),false)
  c.disconnect();await tick()
  assert.equal(starts,1);assert.equal(stops,1);assert.equal(o.connection,'closed')
  assert.equal(c.acceptsLightReply(i),false)
})
test('lighting hotplug and cancelled pending output cannot start or replay',async()=>{
  const i=port('in'),o=port('out','output'),a=access([i],[o],true)
  const {controller:c}=setup(a)
  await c.connect(trusted)
  const d=deferred();o.open=()=>d.promise
  let starts=0,stops=0
  const handlers={allow:()=>true,start:()=>starts++,stop:()=>stops++}
  const pending=c.claimLights(o.id,trusted,handlers)
  await tick()
  assert.equal(await c.selectOutput(o.id),false)
  c.disconnect();d.resolve(o);assert.equal(await pending,false);await tick()
  assert.equal(starts,0);assert.equal(stops,1);assert.ok(o.closed)
  o.open=async()=>{o.connection='open';return o}
  await c.connect(trusted);await c.claimLights(o.id,trusted,handlers)
  o.state='disconnected';a.outputs.delete(o.id);a.onstatechange()
  assert.equal(c.snapshot().lightOutput,null);assert.equal(stops,2);assert.equal(starts,1)
  c.disconnect()
})
