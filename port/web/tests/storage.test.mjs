import test from 'node:test'
import assert from 'node:assert/strict'
import { createWebStorage, acquireStorageOwnership, memoryStorage, memorySongStore, storageInfo, safeWebMusicXml } from '../../../renderer/web/storage.js'
import { openSongDatabase, songTransaction } from '../../../renderer/importer.js'
import { createBackup, readBackup, restoreBackup, validateImportedRecord, webRestoreApplying } from '../../../renderer/backup-format.js'
import { validStoredValue } from '../../../renderer/storage-validation.js'
import { parseMidi } from '../../../renderer/smf.js'

const tick=()=>new Promise(r=>setTimeout(r,0))
function lockManager(){
  let held=false
  return {async request(name,opts,cb){assert.equal(name,'keylight-web-storage-v1');assert.equal(opts.ifAvailable,true);if(held)return cb(null);held=true;try{return await cb({name})}finally{held=false}}}
}
test('exclusive owner, isolated second tab, no Web Locks = temporary, no real writes',async()=>{
  const locks=lockManager(), real=memoryStorage([['lumi.settings','{"volume":50}']])
  const env={navigator:{locks},localStorage:real}
  const one=await createWebStorage({env}),two=await createWebStorage({env})
  assert.equal(one.temporary,false);assert.equal(two.temporary,true);assert.match(two.reason,/Another/)
  two.storage.setItem('lumi.settings','{"volume":99}')
  assert.equal(real.getItem('lumi.settings'),'{"volume":50}')
  assert.equal(two.storage.key(0),'lumi.settings');assert.deepEqual(Object.keys(two.storage),['lumi.settings'])
  one.release();await tick()
  const next=await createWebStorage({env});assert.equal(next.temporary,false);next.release()
  const unavailable=await createWebStorage({env:{navigator:{},get localStorage(){throw Error('must not access')}}})
  assert.equal(unavailable.temporary,true)
})
test('blocked storage and unavailable IDB fail closed; accessible settings snapshot preserved',async()=>{
  const locks=lockManager(),real=memoryStorage([['lumi.days','{}']])
  const env={navigator:{locks},localStorage:real}
  const temp=await createWebStorage({env,probeSongs:async()=>{throw new DOMException('blocked','InvalidStateError')}})
  assert.equal(temp.temporary,true);assert.equal(temp.storage.getItem('lumi.days'),'{}')
  temp.storage.removeItem('lumi.days');assert.equal(real.getItem('lumi.days'),'{}')
  const no=await createWebStorage({env:{navigator:{locks},get localStorage(){throw new DOMException('blocked','SecurityError')}}})
  assert.equal(no.temporary,true)
  const late={request(name,options,cb){return new Promise(r=>setTimeout(()=>Promise.resolve(cb({name})).then(r),20))}}
  const result=await acquireStorageOwnership(late,{timeout:1});assert.match(result.reason,/timed out/)
  await new Promise(r=>setTimeout(r,25))
})
test('persistence and usage are queried, persist only after explicit trusted event',async()=>{
  let prompts=0;const m={persisted:async()=>false,persist:async()=>{prompts++;return true},estimate:async()=>({usage:12,quota:42})}
  assert.deepEqual(await storageInfo(m),{persisted:false,usage:12,quota:42,error:null})
  await storageInfo(m,{request:true,event:{isTrusted:false}});assert.equal(prompts,0)
  assert.equal((await storageInfo(m,{request:true,event:{isTrusted:true}})).persisted,true);assert.equal(prompts,1)
  assert.equal((await storageInfo({estimate:async()=>{throw Error('denied')}})).quota,null)
})
test('temporary quota failure does not partially commit batch; returned records detached',()=>{
  const songs=memorySongStore({maxBytes:200,maxSongs:2})
  songs.putAll([{id:'a',title:'A'}]);const copy=songs.get('a');copy.title='Changed'
  assert.equal(songs.get('a').title,'A')
  assert.throws(()=>songs.putAll([{id:'b',title:'B'},{id:'c',title:'C'}]),{name:'QuotaExceededError'})
  assert.deepEqual(songs.list().map(r=>r.id),['a'])
})
test('IndexedDB blocked, late connection, upgrade/versionchange, and transaction abort',async()=>{
  let request,closed=0
  const idb={open(name,version){assert.equal(name,'keylight');assert.equal(version,1);request={};return request}}
  const p=openSongDatabase(idb);request.onblocked();await assert.rejects(p,{name:'InvalidStateError'})
  request.result={close(){closed++}};request.onsuccess();assert.equal(closed,1)
  const ok=openSongDatabase(idb)
  request.result={close(){closed++}};request.onsuccess();const d=await ok;d.onversionchange();assert.equal(closed,2)
  let t
  const fake={close(){closed++},transaction(name,mode){assert.equal(name,'songs');assert.equal(mode,'readwrite');t={objectStore:()=>({}),abort(){this.onabort()}};return t}}
  const tx=songTransaction('readwrite',()=>({result:'song'}),async()=>fake);await tick()
  t.error=new DOMException('quota','QuotaExceededError');t.onabort();await assert.rejects(tx,{name:'QuotaExceededError'})
  const tx2=songTransaction('readwrite',()=>({result:'song'}),async()=>fake);await tick();t.oncomplete();assert.equal(await tx2,'song')
  await assert.rejects(songTransaction('readwrite',()=>{},async()=>({close(){closed++},transaction(){throw new Error('closed')}})),/closed/)
})
const song={id:'imp-test',title:'Song',notes:[{pitch:60,start:0,dur:1,hand:'right',vel:90}],duration:1,tempo:120,source:'score',audio:new File([new Uint8Array([1,2,3])],'a.wav',{type:'audio/wav'})}
test('desktop v1 backup reads in browser and preserves raw recording, cancel and restore rollback',async()=>{
  const source=memoryStorage([['lumi.settings','{"volume":65}']])
  const result=await createBackup({songs:[song],storage:source})
  const plan=await readBackup(result.blob,{webSafe:true})
  assert.equal(plan.songs[0].title,'Song');assert.deepEqual([...new Uint8Array(await plan.songs[0].audio.arrayBuffer())],[1,2,3])
  const dest=memoryStorage([['lumi.settings','{"volume":25}']])
  let writes=0
  assert.equal((await restoreBackup(result.blob,{storage:dest,listSongs:async()=>[],saveSongs:async()=>writes++,choose:async()=>'cancel',webSafe:true})).restored,false)
  assert.equal(writes,0)
  await assert.rejects(restoreBackup(result.blob,{storage:dest,listSongs:async()=>[],saveSongs:async()=>{assert.equal(webRestoreApplying(),true);throw new DOMException('quota','QuotaExceededError')},choose:async()=>'replace',webSafe:true}),{name:'QuotaExceededError'})
  assert.equal(dest.getItem('lumi.settings'),'{"volume":25}');assert.equal(webRestoreApplying(),false)
  await assert.rejects(readBackup(result.blob.slice(0,-1),{webSafe:true}),/damaged/)
  const back=await createBackup({songs:plan.songs,storage:source,webSafe:true})
  assert.equal((await readBackup(back.blob)).songs[0].id,song.id)
})
test('backup conflicts changing during preview abort without applying stale choices',async()=>{
  const source=memoryStorage([['lumi.settings','{"volume":65}']])
  const result=await createBackup({songs:[song],storage:source})
  const dest=memoryStorage([['lumi.settings','{"volume":25}']])
  let called=0,busy=[]
  await assert.rejects(restoreBackup(result.blob,{storage:dest,listSongs:async()=>[],saveSongs:async()=>called++,webSafe:true,onApplying:v=>busy.push(v),choose:async()=>{dest.setItem('lumi.settings','{"volume":35}');return 'replace'}}),/changed while/)
  assert.equal(called,0);assert.equal(dest.getItem('lumi.settings'),'{"volume":35}');assert.deepEqual(busy,[true,false])
})
test('malicious nested JSON, active XML and invalid song metadata rejected',()=>{
  assert.equal(validStoredValue('lumi.settings',JSON.parse('{"nested":{"__proto__":{"polluted":1}}}')),false)
  assert.equal(validStoredValue('lumi.settings',JSON.parse('{"constructor":{}}')),false)
  assert.equal(safeWebMusicXml('<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "MusicXML" "https://example.com/score.dtd"><score-partwise/>'),'<?xml version="1.0"?><score-partwise/>')
  assert.throws(()=>safeWebMusicXml('<!DOCTYPE x [<!ENTITY y "bad">]><x>&y;</x>'),/entities/)
  assert.throws(()=>safeWebMusicXml('<score-partwise><script/></score-partwise>'),/active/)
  assert.throws(()=>validateImportedRecord({...song,notes:[{pitch:600,start:0,dur:1,hand:'right'}]}),/pitch/)
  assert.equal(validateImportedRecord(song).audio,song.audio)
})
test('strict MIDI import rejects truncated chunks, missing end marker and long VLQ',()=>{
  function midi(track){return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,0,track.length,...track]).buffer}
  const valid=midi([0,0x90,60,90,96,0x80,60,0,0,0xff,0x2f,0])
  assert.equal(parseMidi(valid,{strict:true}).notes.length,1)
  assert.throws(()=>parseMidi(valid.slice(0,-1),{strict:true}),/Truncated/)
  assert.throws(()=>parseMidi(midi([0,0x90,60,90]),{strict:true}),/end marker/)
  assert.throws(()=>parseMidi(midi([0x80,0x80,0x80,0x80,0,0xff,0x2f,0]),{strict:true}),/variable-length/)
})
test('settings quota failure rolls earlier keys back before any song write',async()=>{
  const source=memoryStorage([['lumi.settings','{"volume":65}'],['lumi.days','{"2026-12-19":10}']])
  const b=await createBackup({songs:[song],storage:source})
  const base=memoryStorage([['lumi.settings','{"volume":25}']])
  const dest={get length(){return base.length},key:i=>base.key(i),getItem:k=>base.getItem(k),removeItem:k=>base.removeItem(k),
    setItem(k,v){if(k==='lumi.days')throw new DOMException('quota','QuotaExceededError');base.setItem(k,v)}}
  let writes=0
  await assert.rejects(restoreBackup(b.blob,{storage:dest,listSongs:async()=>[],saveSongs:async()=>writes++,webSafe:true,choose:async()=>'replace'}),{name:'QuotaExceededError'})
  assert.equal(writes,0);assert.equal(base.getItem('lumi.settings'),'{"volume":25}');assert.equal(base.getItem('lumi.days'),null)
})
test('MXL strict archive checks CRC and entry length',async()=>{
  const {unzip}=await import('../../../renderer/importer.js')
  const name=new TextEncoder().encode('score.xml'),data=new TextEncoder().encode('abc'),offset=30+name.length+data.length,dirlen=46+name.length
  const bytes=new Uint8Array(offset+dirlen+22),dv=new DataView(bytes.buffer)
  const u16=(p,v)=>dv.setUint16(p,v,true),u32=(p,v)=>dv.setUint32(p,v,true)
  u32(0,0x04034b50);u16(4,20);u32(14,0x352441c2);u32(18,data.length);u32(22,data.length);u16(26,name.length);bytes.set(name,30);bytes.set(data,30+name.length)
  u32(offset,0x02014b50);u16(offset+6,20);u32(offset+16,0x352441c2);u32(offset+20,data.length);u32(offset+24,data.length);u16(offset+28,name.length);bytes.set(name,offset+46)
  const eocd=offset+dirlen;u32(eocd,0x06054b50);u16(eocd+8,1);u16(eocd+10,1);u32(eocd+12,dirlen);u32(eocd+16,offset)
  assert.equal(new TextDecoder().decode(await unzip(bytes.buffer,{strict:true}).read('score.xml')),'abc')
  bytes[30+name.length]^=1
  await assert.rejects(unzip(bytes.buffer,{strict:true}).read('score.xml'),/Damaged/)
})
