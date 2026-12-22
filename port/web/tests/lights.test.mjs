import test from 'node:test'
import assert from 'node:assert/strict'
import { allowedLightPort, createWebRoliLights, createWebGenericLights } from '../../../renderer/web/lights.js'
import { BlocksLink, ROLI_SYSEX, pack7, checksum, beginApiPacket, endApiPacket, IDENTITY_REQUEST } from '../../../renderer/blocks.js'

const port=(name,id=name)=>({name,id,state:'connected',sent:[],send(data){this.sent.push(Array.from(data))}})
const identity=[0xf0,0x7e,0x7f,6,2,0,0x21,0x10,2,0,6,0,1,3,4,0,0xf7]
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const device=(index,fields)=>{const body=pack7([[0,32],...fields]);return [...ROLI_SYSEX,0x40|index,...body,checksum(body),0xf7]}
const serial='LKBTESTAAAAAAAAA',peer='LKBTESTBBBBBBBBB'
const version=(idx,fw)=>[[6,7],[idx,7],[fw.length,7],...[...fw].map(ch=>[ch.charCodeAt(0),7])]
function topology({units=1,fw='1.3.4',first=serial,index=0}={}) {
  const devices=units===1?[[first,index]]:[[first,index],[peer,15]]
  return device(index,[[1,7],[1,8],[devices.length,7],[units-1,8],
    ...devices.flatMap(([sn,i])=>[...sn.padEnd(16,'\0')].flatMap(c=>[[c.charCodeAt(0),7]]).concat([[i,7],[20,5],[0,1]])),
    ...(units===2?[[index,7],[7,5],[15,7],[0,5]]:[]),...devices.flatMap(([,i])=>version(i,fw))])
}
const config=(idx,item,value=0)=>device(idx,[[0x18,7],[4,4],[item,8],[value,32],[-4,32],[4,32]])
const ack=(idx,c)=>device(idx,[[2,7],[c,10]])
const program=(idx,values)=>device(idx,[[0x28,7],...values.map(v=>[v,32])])
function clock(){
  let now=0,id=0;const tasks=new Map()
  function add(fn,ms,interval){tasks.set(++id,{at:now+ms,fn,interval});return id}
  const cancel=i=>tasks.delete(i)
  return {now:()=>now,timers:{setInterval:(fn,ms)=>add(fn,ms,ms),setTimeout:(fn,ms)=>add(fn,ms,0),clearTimeout:cancel,clearInterval:cancel},
    run(ms){const end=now+ms;for(;;){const next=[...tasks].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;const [i,t]=next;now=t.at;if(t.interval)t.at+=t.interval;else tasks.delete(i);t.fn()}now=end}}
}
const noFlash=p=>assert.ok(p.sent.every(b=>b[6]!==16||(b[7]&15)===1),'no config writes')
function rig(extra={}){
  const c=clock(),p=port('LUMI Keys'),states=[]
  const ctl=createWebRoliLights({port:p,report:(...v)=>states.push(v),now:c.now,timers:c.timers,...extra})
  return {c,p,states,ctl}
}
function probe(r,opts={}){
  r.ctl.receive(identity);r.ctl.receive(topology(opts))
  for(const idx of opts.units===2?[0,15]:[0]){r.ctl.receive(config(idx,4));r.ctl.receive(config(idx,5))}
}
function finish(r,indices=[0]){
  for(const idx of indices)r.ctl.receive(ack(idx,1))
  let cursor=0
  for(let i=0;i<90&&!r.ctl.status().ready;i++){
    r.c.run(33)
    for(const b of r.p.sent.slice(cursor)){
      if(b[6]===2)r.ctl.receive(ack(b[5],b[7]|(b[8]<<7)|((b[9]&3)<<14)))
      if(b[6]===3){
        const v=b.slice(6,-2).reduce((n,x,i)=>n|(BigInt(x)<<BigInt(i*7)),0n)
        const words=[7,39,71].map(shift=>Number((v>>BigInt(shift))&0xffffffffn))
        r.ctl.receive(program(b[5],words))
      }
    }
    cursor=r.p.sent.length
  }
  assert.equal(r.ctl.status().ready,true)
}
test('explicit matching, no ROLI/Party generic, no same input or denied SysEx',()=>{
  const i=port('LUMI Keys','in'),o=port('LUMI Keys','out')
  assert.equal(allowedLightPort('roli-temporary',o,i,true),true)
  assert.equal(allowedLightPort('roli-temporary',o,i,false),false)
  assert.equal(allowedLightPort('roli-temporary',port('ROLI Piano'),i,true),false)
  assert.equal(allowedLightPort('note-ch1',o,i,true),false)
  assert.equal(allowedLightPort('note-ch1',port('PartyKeys 36'),i,true),false)
  assert.equal(allowedLightPort('note-ch1',port('Generic keyboard','out'),port('Generic keyboard','in'),true),false)
  assert.equal(allowedLightPort('finger-channels',port('LED strip'),i,false),true)
})
test('read-only probe then ACK-gated 24-key renderer, end API and no stale frames',()=>{
  const r=rig()
  assert.deepEqual(r.p.sent.slice(0,1),[IDENTITY_REQUEST])
  r.ctl.receive(identity);r.ctl.receive(topology())
  assert.equal(r.p.sent.some(b=>same(b,beginApiPacket(0))),false)
  r.ctl.receive(config(0,4));assert.equal(r.p.sent.some(b=>same(b,beginApiPacket(0))),false)
  r.ctl.receive(config(0,5));assert.ok(r.p.sent.some(b=>same(b,beginApiPacket(0))))
  r.c.run(200);assert.equal(r.p.sent.some(b=>b[6]===2),false)
  finish(r)
  assert.deepEqual(r.ctl.status(),{ready:true,keys:24,base:48})
  r.ctl.update(new Map([[48,{rgb:[255,0,0]}]]));r.c.run(33)
  r.ctl.stop();assert.ok(r.p.sent.some(b=>same(b,endApiPacket(0))))
  const n=r.p.sent.length;r.ctl.update(new Map([[49,{rgb:[255,255,0]}]]));r.c.run(10000)
  assert.equal(r.p.sent.length,n);noFlash(r.p)
})
test('48-key one-port row waits for both block replies; both renderers acknowledge',()=>{
  const r=rig()
  r.ctl.receive(identity);r.ctl.receive(topology({units:2,fw:'1.3.5'}))
  r.ctl.receive(config(0,4));r.ctl.receive(config(0,5))
  assert.equal(r.p.sent.some(b=>same(b,beginApiPacket(0))),false)
  r.ctl.receive(config(15,4));r.ctl.receive(config(15,5))
  assert.ok(r.p.sent.some(b=>same(b,beginApiPacket(15))))
  finish(r,[0,15]);assert.equal(r.ctl.status().keys,48)
  r.ctl.stop();noFlash(r.p)
})
test('wrong identity, 49-key model, dirty journal, unknown firmware, corrupted checksum: fail closed',()=>{
  for(const kind of ['identity','49','dirty','firmware','checksum']){
    const r=rig(kind==='dirty'?{hasDirtyJournal:()=>true}:{})
    if(kind==='identity'){const bad=identity.slice();bad[5]=1;r.ctl.receive(bad)}
    else if(kind==='49')probe(r,{first:'RP4TESTAAAAAAAAA'})
    else if(kind==='firmware')probe(r,{fw:'9.0.0'})
    else if(kind==='dirty')probe(r)
    else {r.ctl.receive(identity);const bad=topology();bad[bad.length-2]^=1;r.ctl.receive(bad);r.c.run(13000)}
    assert.equal(r.states.at(-1)[0],'error',kind)
    assert.equal(r.p.sent.some(b=>same(b,beginApiPacket(0))),false,kind);noFlash(r.p)
    r.ctl.stop()
  }
})
test('no ACK stops bounded renderer; changed topology stops without addressing stale indices',()=>{
  const r=rig();probe(r);r.c.run(7000);assert.equal(r.states.at(-1)[0],'error')
  const n=r.p.sent.length;r.c.run(15000);assert.equal(r.p.sent.length,n);noFlash(r.p)
  const s=rig();probe(s);finish(s)
  const before=s.p.sent.length;s.ctl.receive(topology({index:3}));s.c.run(9000)
  assert.equal(s.states.at(-1)[0],'error');assert.equal(s.p.sent.length,before)
})
test('temporary-only BlocksLink suppresses all persistent config operations and journal writes',()=>{
  const c=clock(),p=port('roli')
  const link=new BlocksLink({temporaryOnly:true,send:b=>p.send(b),timers:c.timers,store:{get(){throw Error('journal read')},set(){throw Error('journal write')}}})
  link.start();link.feed(topology());link.feed(config(0,4));link.setDark(true);link.queuedWrite(serial,34,0)
  assert.equal(link.stepOctave(1),false);link.repairLeftovers();link.read([{serial,index:0}],'dark');c.run(4000)
  noFlash(p);link.stop()
})
test('generic diff, protocol, test and cleanup send only selected port note offs',()=>{
  let now=100;const p=port('strip'),ctl=createWebGenericLights({port:p,mode:'split-ch1-2',now:()=>now})
  ctl.update([{pitch:60,hand:'left'}]);now+=40;ctl.update([{pitch:60,hand:'left'}])
  assert.deepEqual(p.sent,[[0x91,60,100]])
  ctl.stop();assert.deepEqual(p.sent.at(-1),[0x81,60,0])
  now+=1000;ctl.update([{pitch:61}]);assert.equal(p.sent.length,2)
})
