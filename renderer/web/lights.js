// Browser-only light routing. No persistent device changes, no raw serials in
// UI/report messages, no implicit fallback to a different device or protocol.
import { BlocksLink, parseIdentity, parsePacket, isBlocksPacket } from '../blocks.js'
import { createMidiLights, MIDI_LIGHT_MODES } from '../midi-lights.js'
import { partyProfileFor } from '../party-lights.js'

const label = p => String(p?.name || '').trim().toLowerCase()
const roli = p => /roli|lumi|\bpiano m\b/i.test([p?.manufacturer,p?.name].join(' '))
const lumi = p => /lumi|\bpiano m\b/i.test(label(p))
export const WEB_LIGHT_MODES = [{id:'roli-temporary',label:'LUMI / Piano M (experimental RGB)'}, ...MIDI_LIGHT_MODES.filter(m=>m.id!=='off')]
export function allowedLightPort(mode,p,input,sysex) {
  if(!p || p.state==='disconnected' || partyProfileFor(p) || /airwave/i.test(label(p))) return false
  if(mode==='roli-temporary') return !!sysex && lumi(p) && lumi(input) && label(p)===label(input)
  return WEB_LIGHT_MODES.some(m=>m.id===mode) && !roli(p) &&
    // Outputs that echo the selected keyboard could score their own light notes.
    (!input || (p.id!==input.id && label(p)!==label(input))) && !!label(p)
}
const BLACK=[0,0,0]
const firmwareAllowed=fw=>fw==='1.3.2'||fw==='1.3.4'||fw==='1.3.5'
const topologyKey = (m,master) => JSON.stringify([master,m.devices.map(d=>[d.serial,d.index]).sort(),m.links.map(l=>[l.a,l.portA,l.b,l.portB]).sort()])
function safeTopology(m) {
  const d=m.devices
  if(!d.length || d.length>2 || d.some(b=>!/^LKB[A-Z0-9]+$/i.test(b.serial)||b.index<0||b.index>63) ||
      new Set(d.map(b=>b.serial)).size!==d.length || new Set(d.map(b=>b.index)).size!==d.length) return false
  if(d.length===1) return m.links.length===0
  if(m.links.length!==1) return false
  const l=m.links[0], west=p=>p===0||p===1, east=p=>p===6||p===7
  return l.a!==l.b&&d.some(b=>b.index===l.a)&&d.some(b=>b.index===l.b)&&
    ((west(l.portA)&&east(l.portB))||(east(l.portA)&&west(l.portB)))
}

// One explicitly matched LUMI/Piano M output. Identity/topology/firmware and
// config replies must arrive before API mode starts. 49-key and unknown
// firmware are refused, rather than reusing the 24-key heap layout.
export function createWebRoliLights({port,report=()=>{},onFailure=()=>{},hasDirtyJournal=()=>false,
  timers=globalThis,now=()=>performance.now()}={}) {
  let alive=true, stopping=false, running=false, ready=false, sig=null, lastReply=now(), probeTimer=null, watchdog=null
  let topology=null, identity=false, topoKey=null, testUntil=0
  const link=new BlocksLink({temporaryOnly:true,timers,now,send:bytes=>{
    if(!alive) return
    try {port.send(bytes)} catch {timers.setTimeout(()=>fail('MIDI lighting send failed.'),0)}
  },onLightsState:state=>{
    if(!alive||stopping) return
    if(state==='failed') {timers.setTimeout(()=>fail('Temporary renderer did not acknowledge. Lights disabled.'),0);return}
    if(state==='ready'&&running) {
      ready=true;sig=null;timers.clearTimeout(probeTimer);probeTimer=null
      report('ready','Experimental RGB ready. Keyboard octave buttons are unavailable in temporary mode.')
    } else if(state==='probing'&&ready) {ready=false;timers.setTimeout(()=>fail('Renderer reset; reconnect lights manually.'),0)}
  }})
  function stop(end=true) {
    if(!alive||stopping) return
    stopping=true
    if(probeTimer!=null) timers.clearTimeout(probeTimer)
    if(watchdog!=null) timers.clearInterval(watchdog)
    // End API mode before closing the MIDI output. Firmware also has a keepalive timeout.
    if(end)link.stopLights();link.stop();alive=false;ready=false
  }
  function fail(message,end=true) {if(!alive||stopping)return;stop(end);report('error',message);onFailure()}
  function check() {
    // Some verified LUMI firmware does not answer Universal Device Inquiry.
    // A supplied identity must still match, but the complete Blocks topology,
    // per-block firmware and config reads are the activation proof.
    if(!alive||running||!topology||!link.info) return
    const blocks=link.info.blocks
    if(blocks.length!==topology.devices.length||blocks.some(b=>b.model!=='keys24')) return fail('Unverified keyboard topology; lights disabled.')
    if(blocks.some(b=>b.firmware && !firmwareAllowed(b.firmware))) return fail('Firmware not verified for browser RGB; lights disabled.')
    if(blocks.some(b=>hasDirtyJournal(b.serial))) return fail('A previous device configuration needs recovery in the native app. Lights disabled.')
    if(!blocks.every(b=>firmwareAllowed(b.firmware)&&link.responders.has(b.serial)&&Number.isInteger(link.config.get(b.index)?.[4])&&Number.isInteger(link.config.get(b.index)?.[5]))) return
    if(!Number.isInteger(link.lowestNote())||link.lowestNote()<0||link.lowestNote()+blocks.length*24>128) return fail('Keyboard note range could not be verified.')
    running=true
    link.setOwnedSerials(blocks.map(b=>b.serial))
    report('probing','Starting temporary full-colour renderer…')
    link.startLights()
  }
  function receive(data) {
    if(!alive) return false
    const bytes=Array.from(data||[])
    if(bytes.at(-1)!==0xf7||bytes.slice(1,-1).some(b=>!Number.isInteger(b)||b<0||b>127)) return false
    const id=parseIdentity(bytes)
    if(id) {
      if(bytes.length!==17||!id.roli||id.family!==2||id.model!==6||!firmwareAllowed(id.version)){fail('Unexpected MIDI identity; lights disabled.');return true}
      identity=true;link.feed(bytes);check();return true
    }
    if(!isBlocksPacket(bytes)) return false
    const packet=parsePacket(bytes)
    if(!packet?.fromDevice||!packet.ok) return true
    for(const m of packet.messages) {
      if(m.type==='topologyExtend'||m.type==='topologyEnd') {fail('Unsupported extended topology.',false);return true}
      if(m.type==='topology') {
        if(!safeTopology(m)||!m.devices.some(b=>b.index===packet.index)){fail('Unknown, 49-key or unsupported joined topology.',false);return true}
        const next=topologyKey(m,packet.index)
        if(topoKey&&topoKey!==next){fail('Keyboard topology changed. Enable lights again after reconnecting.',false);return true}
        topoKey=next;topology=m;lastReply=now()
      }
      if(running&&m.type==='version'&&m.text!==link.info?.blocks.find(b=>b.index===m.index)?.firmware){fail('Firmware changed. Lights disabled.',false);return true}
    }
    link.feed(bytes)
    // A config response must actually come from every block (not inferred
    // from the shared cable or a matching display name).
    if(!running&&packet.messages.some(m=>m.type==='topology')) for(const b of link.info?.blocks||[]) link.queuedRead(b.index,[4,5])
    check();return true
  }
  function update(target,brightness=1) {
    if(!alive||!ready) return
    const base=link.lowestNote(), count=link.info.blocks.length*24
    if(!Number.isInteger(base)||base<0||base+count>128) return fail('Keyboard note range changed unexpectedly.')
    const testing=now()<testUntil
    const frame=Array.from({length:count},(_,i)=>{
      if(testing)return [0,4,7].includes(i)?[80,180,255]:BLACK
      const s=target?.get(base+i)
      if(!s)return BLACK
      const rgb=Array.isArray(s.rgb)&&s.rgb.length===3?s.rgb:[255,180,80]
      return rgb.map(v=>Math.max(0,Math.min(255,Number(v)||0))*(s.dim?0.3:1))
    })
    const key=JSON.stringify([brightness,frame])
    if(key===sig)return
    sig=key
    link.info.blocks.forEach((b,i)=>link.setKeyFrame(b.serial,frame.slice(i*24,(i+1)*24),brightness))
  }
  report('probing','Checking keyboard topology, firmware and config…')
  probeTimer=timers.setTimeout(() => {
    console.log('LUMI timeout', {
      identityReceived: identity,
      topologyReceived: !!topology,
      blocks: (link.info?.blocks ?? []).map(b => ({
        firmware: b.firmware ?? null,
        responded: link.responders.has(b.serial),
        octave: link.config.get(b.index)?.[4] ?? null,
        transpose: link.config.get(b.index)?.[5] ?? null
      }))
    })
    fail('No verified keyboard reply or renderer acknowledgement. Lights disabled.')
  }, 12000)
  watchdog=timers.setInterval(()=>{if(now()-lastReply>9000)fail('Keyboard stopped replying. Lights disabled.')},1000)
  link.start()
  return {receive,update,test(){if(ready){testUntil=now()+800;sig=null;update(new Map())}},stop,
    status:()=>({ready,keys:ready?link.info.blocks.length*24:0,base:ready?link.lowestNote():null})}
}

export function createWebGenericLights({port,mode,report=()=>{},onFailure=()=>{},now=()=>performance.now()}={}) {
  let active=true, failed=false, testUntil=0,last=0
  const driver=createMidiLights({send:(p,data)=>{
    try {p.send(data)} catch {failed=true}
  }})
  driver.setPort(port);driver.setMode(mode)
  report('ready','Generic lights ready. Select only a dedicated lighting output; MIDI notes can sound on an instrument.')
  function stop(){if(!active)return;active=false;driver.clear();driver.setPort(null)}
  function update(notes, force=false){
    if(!active)return
    const at=now()
    if(!force&&at-last<33)return
    last=at
    driver.update(at<testUntil?[{pitch:60},{pitch:64},{pitch:67}]:notes)
    if(failed){stop();report('error','Generic light output failed. Reconnect manually.');onFailure()}
  }
  return {update,test(){testUntil=now()+800;update([],true)},stop,status:()=>({ready:active})}
}
