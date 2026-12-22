import { chooseBleMidi, openBleMidi } from './bluetooth-midi.js'
import { acquireMidiOwnership } from './ownership.js'

const live = p => p && p.state !== 'disconnected'
const list = map => [...(map?.values() || [])].filter(live)
const close = p => { try { return Promise.resolve(p?.close?.()).catch(() => {}) } catch { return Promise.resolve() } }
const text = e => e?.message || 'MIDI port unavailable'
const CHANNEL_LENGTH = status => status >= 0xc0 && status < 0xe0 ? 2 : 3
export function validChannelMessage(data) {
  const bytes = Array.from(data || [])
  const status = bytes[0]
  return Number.isInteger(status) && status >= 0x80 && status <= 0xef &&
    bytes.length === CHANNEL_LENGTH(status) && bytes.slice(1).every(v => Number.isInteger(v) && v >= 0 && v < 128)
}
export function midiMetadata(access) {
  const meta = map => new Map(list(map).map(p => [p.id, {
    id:p.id, name:p.name, manufacturer:p.manufacturer, state:p.state, connection:p.connection, type:p.type
  }]))
  return access ? { inputs:meta(access.inputs), outputs:meta(access.outputs), sysexEnabled:!!access.sysexEnabled } : null
}

// Dependency-injected, independently testable session. Only selected ports are
// opened, no automatic hardware output. Never persist IDs between permissions.
export function createWebMidi({ navigator: nav=globalThis.navigator, secure=globalThis.isSecureContext,
  visible=()=>!globalThis.document?.hidden, change=()=>{}, timeout=2500, allowInput=()=>true, allowOutput=()=>true,
  bluetoothAllowed=false, openBluetooth=openBleMidi, reconnectDelay=350 }={}) {
  let channel=null
  let transport=null, bleDevice=null, bleAbort=null, chooserPending=false
  let generation=0, inputEpoch=0, outputEpoch=0, releaseLock=null, access=null, input=null, output=null
  let lightOutput=null, lightPending=null, lightEpoch=0, lightStop=null
  const closingLights=new WeakSet()
  let inputPending=null, outputPending=null, state='idle', message='Connect MIDI to use a physical keyboard.', sysex=false, outputError=null
  const channels=new Set(), openingPorts=new WeakSet()
  const snapshot=()=>({ state,message,access,input,output,sysex,inputPending,outputPending,outputError,lightOutput,lightPending,
    transport, canReconnect:!!bleDevice, bluetoothOutputSupported:!!access?.outputSupported,
    bluetoothOutputAllowed:access?.transport==='bluetooth' && access.outputs.size>0 })
  const emit=()=>change(snapshot())
  const current=g=>g===generation && !!releaseLock && visible()
  const present=(map,p)=>live(p) && map?.get(p.id)===p
  const set=(s,m)=>{state=s;message=m;emit()}
  const baseMessage=()=>transport==='bluetooth'?'Direct Bluetooth MIDI. Hardware lighting is unavailable on this connection.':sysex?'SysEx permission granted.':'Ordinary MIDI only; SysEx not granted.'
  const refreshMessage=()=>input ? 'Keyboard connected. '+baseMessage() : list(access?.inputs).filter(allowInput).length ?
    'Choose a MIDI input. '+baseMessage() : 'No MIDI keyboard found. Plug it in or play on screen. '+baseMessage()
  // The lighting lease is released synchronously before input/lock teardown.
  // The callback may send final off/end-API packets while the port is still open.
  function clearLights() {
    lightEpoch++
    const p=lightOutput, stop=lightStop
    lightOutput=null;lightPending=null;lightStop=null
    try {stop?.()} catch {}
    if(!p) return Promise.resolve()
    closingLights.add(p)
    return close(p).finally(()=>closingLights.delete(p))
  }
  function releaseLights(){const work=clearLights();emit();return work}
  async function claimLights(id,event,{allow=()=>false,start,stop}={}) {
    if(transport==='bluetooth'||!event?.isTrusted||!access||!current(generation)||state!=='ready'||lightPending||lightOutput) return false
    const p=access.outputs.get(id)
    if(!present(access.outputs,p)||p===output||p===outputPending||closingLights.has(p)||!allow(p,input,sysex)) return false
    const g=generation,e=++lightEpoch
    lightPending=p;lightStop=stop;emit()
    const valid=()=>current(g)&&e===lightEpoch&&present(access?.outputs,p)&&p!==output&&p!==outputPending&&allow(p,input,sysex)
    try {
      await openPort(p,valid)
      if(!valid()) return false
      lightOutput=p
      start?.(p,input,sysex)
      return true
    } catch {if(e===lightEpoch) {await clearLights();emit()}return false}
    finally {if(e===lightEpoch&&current(g)){lightPending=null;emit()}}
  }
  const clearInput=()=>{
    const old=input
    void clearLights()
    input=null; inputEpoch++
    if(old) old.onmidimessage=null
    return close(old)
  }
  const panic=()=>{
    if(!output) return false
    let ok=true
    try { output.clear?.() } catch { ok=false }
    if(live(output)) for(const ch of channels) for(const bytes of [[0xb0|ch,64,0],[0xb0|ch,123,0],[0xb0|ch,120,0],[0xe0|ch,0,64]]) {
      try { output.send(bytes) } catch { ok=false }
    }
    channels.clear()
    return ok
  }
  const clearOutput=()=>{
    outputEpoch++
    const old=output
    if(old) panic()
    output=null
    return close(old)
  }
  // Check both after open and on resolution after timeout/cancel. A stale port
  // never gets a handler or is selected. Its own pending open is closed again.
  async function openPort(port, valid) {
    let timer, expired=false
    if(openingPorts.has(port)) throw new Error('Previous MIDI open is still settling; try again later')
    openingPorts.add(port)
    const opening=Promise.resolve().then(()=>{if(!valid()) throw new Error('MIDI open cancelled');return port.open()})
    opening.then(async()=>{if(expired||!valid()) await close(port)},()=>{}).finally(()=>openingPorts.delete(port))
    try {
      await Promise.race([opening,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('MIDI port did not open in time'))},timeout)})])
      if(!valid()||!live(port)||port.connection==='pending') throw new Error('MIDI port changed or is unavailable')
    } finally {clearTimeout(timer)}
  }
  async function selectInput(id) {
    if(!access||!current(generation)||state!=='ready'||inputPending) return false
    if(input?.id===id && present(access.inputs,input)) return true
    const g=generation, oldClose=clearInput()
    const e=inputEpoch
    inputPending=null
    const p=id?access.inputs.get(id):null
    if(!id) { message=refreshMessage();emit();await oldClose;return true }
    if(!present(access.inputs,p)||!allowInput(p)) {message='MIDI input unavailable. Choose another input.';emit();return false}
    inputPending=p
    message='Opening '+(p.name||'MIDI input')+'…';emit()
    const valid=()=>current(g)&&e===inputEpoch&&present(access?.inputs,p)
    try {
      await oldClose
      if(!valid()) return false
      await openPort(p,valid)
      if(!valid()) return false
      input=p;message=refreshMessage();return true
    } catch(err) {if(valid()) message='Could not open MIDI input: '+text(err);return false}
    finally {if(e===inputEpoch&&current(g)){inputPending=null;emit()}}
  }
  async function selectOutput(id) {
    if(!access||!current(generation)||state!=='ready'||outputPending) return false
    if(output?.id===id&&present(access.outputs,output)) return true
    const g=generation, oldClose=clearOutput(), e=outputEpoch
    outputPending=null;outputError=null
    if(!id){emit();await oldClose;return true}
    const p=access.outputs.get(id)
    if(!present(access.outputs,p)||!allowOutput(p)||p===lightOutput||p===lightPending||closingLights.has(p)){outputError='MIDI output unavailable or reserved for key lights.';emit();return false}
    outputPending=p;emit()
    const valid=()=>current(g)&&e===outputEpoch&&present(access?.outputs,p)
    try {
      await oldClose
      if(!valid()) return false
      await openPort(p,valid)
      if(!valid()) return false
      output=p;return true
    } catch(err){if(valid()) outputError='Could not open MIDI output: '+text(err);return false}
    finally {if(e===outputEpoch&&current(g)){outputPending=null;emit()}}
  }
  function onPorts() {
    if(!access||!current(generation)) return
    if((input&&!present(access.inputs,input))||(inputPending&&!present(access.inputs,inputPending))){
      void clearInput();inputPending=null
      void clearOutput();outputPending=null;outputError='Keyboard disconnected; choose an output again.'
      message='Keyboard disconnected. Choose an input to reconnect.'
    }
    if((lightOutput&&!present(access.outputs,lightOutput))||(lightPending&&!present(access.outputs,lightPending))) void clearLights()
    if((output&&!present(access.outputs,output))||(outputPending&&!present(access.outputs,outputPending))){
      void clearOutput();outputPending=null;outputError='MIDI output disconnected; choose it again.'
    }
    if(!inputPending&&!input&&message.startsWith('No MIDI keyboard')) message=refreshMessage()
    emit()
  }
  function disconnect(reason='MIDI disconnected. Connect MIDI to resume.') {
    generation++
    const lock=releaseLock;releaseLock=null
    bleAbort?.abort()
    bleAbort=null
    const previous=access
    if(previous) previous.onstatechange=null
    const lightClose=clearLights()
    const work=[lightClose,clearInput(),clearOutput()]
    inputPending=null;outputPending=null;access=null;sysex=false;outputError=null;transport=null
    // Hold same-origin ownership during close; bounded in case the device vanishes.
    if(lock) {
      let timer=setTimeout(lock,timeout)
      Promise.allSettled(work).then(() => previous?.close?.()).catch(() => {})
        .finally(()=>{clearTimeout(timer);lock()})
    }
    set('idle',reason)
  }
  async function connect(event) {
    if(!event?.isTrusted||state==='connecting'||state==='ready') return false
    if(!secure||typeof nav?.requestMIDIAccess!=='function') {set('error',!secure?'MIDI needs HTTPS or localhost.':'Web MIDI is unavailable. Play on screen.');return false}
    if(!visible()) return false
    const g=++generation
    transport='web-midi'
    set('connecting','Acquiring MIDI ownership…')
    const lock=await acquireMidiOwnership(nav.locks)
    if(g!==generation||!visible()){lock.release?.();return false}
    if(!lock.release){transport=null;set('error',lock.reason);return false}
    releaseLock=lock.release
    set('connecting','Requesting MIDI permission…')
    try {
      let result
      try {result=await nav.requestMIDIAccess({sysex:true})}
      catch(err){if(!current(g)) return false;result=await nav.requestMIDIAccess({sysex:false})}
      if(!current(g)) return false
      access=result;sysex=!!result.sysexEnabled
      access.onstatechange=onPorts
      set('ready',refreshMessage())
      const candidates=list(access.inputs).filter(allowInput)
      if(candidates.length===1) await selectInput(candidates[0].id)
      return current(g)
    } catch(err){
      if(current(g)){disconnect();set('error','MIDI permission unavailable: '+text(err)+'. Play on screen or try again.')}
      return false
    }
  }
  async function connectBluetooth(event, { reconnect=false }={}) {
    if (!event?.isTrusted || !visible() || state==='connecting' || state==='ready' || chooserPending) return false
    if (!bluetoothAllowed || !secure || typeof nav?.bluetooth?.requestDevice!=='function' ||
        typeof nav.locks?.request!=='function') {
      set('error','Direct Bluetooth MIDI is unavailable. Try an OS-paired keyboard through Connect MIDI.')
      return false
    }
    if (reconnect && !bleDevice) return false
    const g=++generation
    transport='bluetooth'
    const controller=new AbortController()
    bleAbort=controller
    set('connecting',reconnect?'Reconnecting Bluetooth keyboard…':'Choose a Bluetooth MIDI device…')
    // Request the chooser in the click handler's activation. Acquire the same
    // hardware lease as Web MIDI before opening the selected device's GATT link.
    let deviceResult
    if (!reconnect) {
      chooserPending=true
      try {
        deviceResult=Promise.resolve(chooseBleMidi(nav.bluetooth))
          .then(device=>({device}), error=>({error}))
          .finally(()=>{chooserPending=false})
      } catch (error) {
        chooserPending=false
        deviceResult=Promise.resolve({error})
      }
    }
    const lock=await acquireMidiOwnership(nav.locks)
    if (g!==generation || !visible()) { lock.release?.(); return false }
    if (!lock.release) {
      transport=null
      bleAbort=null
      set('error',lock.reason)
      return false
    }
    releaseLock=lock.release
    try {
      const result=reconnect?{device:bleDevice}:await deviceResult
      if (!current(g)) return false
      if (result.error) throw result.error
      bleDevice=result.device
      set('connecting','Opening Bluetooth MIDI…')
      const open=()=>openBluetooth(bleDevice,{
        signal:controller.signal,
        invalidInput:()=>{if(current(g)) disconnect('Invalid Bluetooth MIDI packet. Reconnect the keyboard to continue.')}
      })
      let resultAccess
      try { resultAccess=await open() }
      catch (error) {
        if (!reconnect || !current(g) || error.name!=='NetworkError') throw error
        await new Promise(resolve=>setTimeout(resolve,reconnectDelay))
        if (!current(g)) return false
        resultAccess=await open()
      }
      if (!current(g)) { await resultAccess.close(); return false }
      access=resultAccess
      access.onstatechange=event=>{
        if (!current(g)) return
        if (event?.port?.type==='input' && event.port.state==='disconnected') {
          disconnect(event.message || 'Bluetooth keyboard disconnected. Reconnect to continue.')
        } else onPorts()
      }
      set('ready','Opening Bluetooth keyboard input…')
      const first=access.inputs.values().next().value
      if (!first || !await selectInput(first.id)) {
        if (current(g)) disconnect('Could not open the Bluetooth MIDI input. Reconnect to try again.')
        return false
      }
      return current(g)
    } catch(error) {
      if (current(g)) {
        disconnect()
        const reason=error.name==='NotFoundError'?'No Bluetooth MIDI device was selected or found.':
          error.name==='SecurityError' || error.name==='NotAllowedError'?'Bluetooth access was blocked by the browser.':
            'Could not connect Bluetooth MIDI: '+text(error)+'.'
        set('error',reason+' Try again or connect through your operating system.')
      }
      return false
    }
  }
  function setBluetoothOutput(value,event) {
    if (!event?.isTrusted || !current(generation) || transport!=='bluetooth' || !access) return false
    return access.setOutputAllowed(value)
  }
  function send(data,timestamp) {
    if(!validChannelMessage(data)) throw new TypeError('Expected one MIDI channel voice message')
    if(timestamp!==undefined&&(!Number.isFinite(timestamp)||timestamp<0)) throw new RangeError('Invalid MIDI timestamp')
    if(!output||!current(generation)||!present(access?.outputs,output)) return false
    const bytes=Array.from(data)
    // mark before send in case a partially failing driver accepted the message
    channels.add(bytes[0]&15)
    try {timestamp===undefined?output.send(bytes):output.send(bytes,timestamp);return true}
    catch(err){void clearOutput();outputError='MIDI output failed: '+text(err);emit();return false}
  }
  return {connect,connectBluetooth,setBluetoothOutput,disconnect,selectInput,selectOutput,send,panic,snapshot,claimLights,releaseLights,
    acceptsLightReply:p=>current(generation)&&!!lightOutput&&sysex&&input===p&&present(access?.inputs,p),
    setChannel(value){if(value!==null&&(!Number.isInteger(value)||value<0||value>15)) throw new RangeError('Invalid MIDI channel');if(channel!==value){panic();channel=value}},
    accepts:(p,data)=>current(generation)&&input===p&&present(access?.inputs,p)&&
      (data===undefined||(validChannelMessage(data)&&(channel===null||(data[0]&15)===channel))),
    outputAdapter:{setOutputs(){}, select:selectOutput, send, panic, disconnect:()=>selectOutput(''),
      status:()=>({selectedId:output?.id||null,error:outputError,pending:!!outputPending})}}
}
