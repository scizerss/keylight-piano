// Browser storage ownership is independent from physical MIDI ownership. Keep
// the lock for the lifetime of the document (also while hidden): a stale tab
// must not resume writing a cached settings object after another tab edits it.
export const STORAGE_LOCK = 'keylight-web-storage-v1'
export function memoryStorage(entries=[]) {
  const values=new Map(entries)
  const api={
    get length(){return values.size},
    key(i){return [...values.keys()][i]??null},
    getItem(k){return values.get(String(k))??null},
    setItem(k,v){
      k=String(k);v=String(v)
      let size=k.length+v.length
      for(const [id,raw] of values)if(id!==k)size+=id.length+raw.length
      if(size>5*1024*1024)throw new DOMException('Temporary settings are full','QuotaExceededError')
      values.set(k,v)
    },
    removeItem(k){values.delete(String(k))}
  }
  // Existing app uses Object.keys(Storage) to enumerate progress entries.
  return new Proxy(api,{
    ownKeys:()=>[...values.keys()].filter(k=>!Object.hasOwn(api,k)),
    getOwnPropertyDescriptor:(_t,k)=>values.has(k)?{configurable:true,enumerable:true,value:values.get(k)}:undefined
  })
}
function failure(message){return {reason:message}}
export function acquireStorageOwnership(locks,{timeout=1500}={}) {
  if(typeof locks?.request!=='function') return Promise.resolve(failure('Exclusive browser storage ownership is unavailable.'))
  return new Promise(resolve=>{
    let settled=false
    const finish=value=>{
      if(settled){value.release?.();return}
      settled=true;clearTimeout(timer);resolve(value)
    }
    const timer=setTimeout(()=>finish(failure('Browser storage ownership timed out.')),timeout)
    try{
      Promise.resolve(locks.request(STORAGE_LOCK,{mode:'exclusive',ifAvailable:true},lock=>{
        if(!lock){finish(failure('Another Keylight tab owns saved data.'));return}
        return new Promise(release=>finish({release}))
      })).catch(()=>finish(failure('Browser storage ownership could not be acquired.')))
    }catch{finish(failure('Browser storage ownership could not be acquired.'))}
  })
}
function snapshot(storage) {
  const entries=[]
  if(!storage)return entries
  try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith('lumi.')){const v=storage.getItem(k);if(v!==null)entries.push([k,v])}}}catch{}
  return entries
}
function probeSettings(storage){
  const key='keylight.storage-probe.'+Math.random().toString(36).slice(2)
  try{storage.setItem(key,'1');if(storage.getItem(key)!=='1')throw new Error('Storage did not retain a write')}
  finally{storage.removeItem(key)}
}
export async function createWebStorage({env=globalThis,probeSongs=async()=>{},lockTimeout}={}) {
  let locks,manager
  try{locks=env.navigator?.locks}catch{}
  try{manager=env.navigator?.storage}catch{}
  const owner=await acquireStorageOwnership(locks,{timeout:lockTimeout})
  const temporary=(reason,entries=[])=>({temporary:true,reason,storage:memoryStorage(entries),storageManager:manager})
  if(!owner.release)return temporary(owner.reason)
  let storage
  try{
    storage=env.localStorage
    if(!storage)throw new Error('Local storage is unavailable')
    probeSettings(storage)
    await probeSongs()
    return {temporary:false,storage,storageManager:manager,release:owner.release}
  }catch(error){
    // Preserve any accessible settings in a private session snapshot; never
    // write defaults over inaccessible data or silently use the real song DB.
    const entries=snapshot(storage)
    owner.release()
    return temporary('Saved browser storage is unavailable ('+(error?.name||'storage error')+').',entries)
  }
}
let runtime=null
export function setRuntimeStorage(value){runtime=value;globalThis.window?.dispatchEvent(new Event('keylight:storage-ready'))}
export function runtimeStorageReady(){return runtime!==null}
export function runtimeStorage(){return runtime?.storage??globalThis.localStorage}
export async function storageInfo(manager,{request=false,event}={}) {
  let persisted=null,usage=null,quota=null,error=null
  if(!manager)return {persisted,usage,quota,error:'Storage management is unavailable.'}
  if(request&&event?.isTrusted&&typeof manager.persist==='function') {
    try{persisted=await manager.persist()}catch{error='Persistent storage request was unavailable.'}
  }
  if(persisted===null&&typeof manager.persisted==='function')try{persisted=await manager.persisted()}catch{}
  if(typeof manager.estimate==='function')try{
    const data=await manager.estimate()
    usage=Number.isFinite(data.usage)&&data.usage>=0?data.usage:null
    quota=Number.isFinite(data.quota)&&data.quota>=0?data.quota:null
  }catch{}
  return {persisted:typeof persisted==='boolean'?persisted:null,usage,quota,error}
}
// Isolated temporary library. Cloning matches IndexedDB read semantics and a
// bounded batch is validated as a whole before committing any records.
export function memorySongStore({maxBytes=128*1024*1024,maxSongs=1000}={}) {
  let records=new Map()
  const clone=v=>structuredClone(v)
  function putAll(items){
    const next=new Map(records)
    for(const item of items)next.set(item.id,clone(item))
    let size=0
    for(const item of next.values()){
      const {audio,...metadata}=item
      size+=(audio?.size||0)+JSON.stringify(metadata).length*2
      if(size>maxBytes||next.size>maxSongs)throw new DOMException('Temporary library is full; export a backup before adding more.','QuotaExceededError')
    }
    records=next
    return items.map(clone)
  }
  return {putAll,list:()=>[...records.values()].map(clone),get:id=>records.has(id)?clone(records.get(id)):undefined,delete:id=>records.delete(id)}
}

// Standard MusicXML public/system declarations are common: strip them rather
// than fetch a DTD. Internal entities, executable/embedding nodes and XML
// stylesheets are refused in untrusted browser imports.
export function safeWebMusicXml(text) {
  if(typeof text!=='string'||text.length>16*1024*1024)throw new Error('MusicXML is too large for this browser.')
  if(/<!ENTITY\b|<!DOCTYPE[^>]*\[|<\?xml-stylesheet\b|<(?:[\w.-]+:)?(?:script|iframe|object|embed|foreignObject)\b/i.test(text))throw new Error('MusicXML contains unsupported active content or entities.')
  const clean=text.replace(/<!DOCTYPE\s+[^>]*>/gi,'')
  if((clean.match(/<note(?:\s|>)/gi)||[]).length>100000)throw new Error('MusicXML contains too many notes.')
  return clean
}
