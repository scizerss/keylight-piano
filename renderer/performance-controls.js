import { tr } from './i18n.js'
import { createMidiOut } from './midi-out.js'
import { airwavePort, createAirwave, createAirwavePedal } from './airwave.js'
import { setAirExpression, setSustain } from './audio.js'

export function mountPerformanceControls(notice) {
  const outputSelect = document.getElementById('instrumentOutput')
  const gestureSelect = document.getElementById('gestureInput')
  const gestureStatus = document.getElementById('gestureStatus')
  const outputStatus = document.getElementById('instrumentOutputStatus')
  const panicButton = document.getElementById('midiPanic')
  const pedalToggle = document.getElementById('airPedal')
  const pedalRow = document.getElementById('airPedalRow')
  const pedal = createAirwavePedal((down) => setSustain(down, 'airwave'))
  let pedalPort = null
  const usePedal = async () => {
    const port = pedalToggle.checked ? pedalPort : null
    pedal.select(port)
    if (!port) return
    try { await port.open() } catch (_e) {
      if (pedalPort !== port || !pedalToggle.checked) return
      pedal.dispose()
      pedalToggle.checked = false
      notice(tr('Could not open the Airwave pedal. Reconnect it and try again.'))
    }
  }
  pedalToggle.onchange = usePedal
  const output = createMidiOut()
  let access = null
  let pianoInputs = []
  let gestureId = '', gesturePort = null
  const gesture = createAirwave({ onExpression: (value) => {
    const state = gesture.getState()
    const hasTilt = state.gestures.tiltLeft !== undefined || state.gestures.tiltRight !== undefined
    setAirExpression({ ...value, tilt: hasTilt ? value.tilt * 2 - 1 : 0 })
    gestureStatus.textContent = state.status === 'receiving' ? tr('Receiving gestures: raise {0}%, grasp {1}%', Math.round(value.raise * 100), Math.round(value.grasp * 100))
      : state.connected ? tr('Waiting for expression MIDI from host software') : tr('Off or disconnected')
  } })
  const fill = (select, ports, selected) => {
    select.replaceChildren(Object.assign(document.createElement('option'), { value: '', textContent: tr('Off') }),
      ...ports.map((port) => Object.assign(document.createElement('option'), { value: port.id, textContent: port.name || tr('Unnamed MIDI port') })))
    select.value = ports.some((port) => port.id === selected) ? selected : ''
  }
  const updateOutput = () => {
    const state = output.status()
    outputSelect.value = state.selectedId || ''
    panicButton.disabled = !state.selectedId
    outputStatus.textContent = state.error || (state.selectedId ? tr('Your live playing is routed to this instrument') : tr('Off. Keyboard lighting uses its own connection.'))
  }
  outputSelect.onchange = () => { output.select(outputSelect.value); updateOutput() }
  gestureSelect.onchange = async () => {
    gestureId = gestureSelect.value
    const port = access?.inputs.get(gestureId) || null
    gesturePort = port
    gesture.selectInput(port, pianoInputs)
    gesture.setEnabled(!!port)
    if (port) {
      try { await port.open() } catch (error) {
        if (!(error instanceof Error)) throw error
        if (gesturePort !== port) return
        gesture.disconnect(); gestureId = ''; gesturePort = null; gestureSelect.value = ''; notice(tr('Gesture input unavailable: {0}', error.message))
      }
    }
  }
  panicButton.onclick = () => { const sent = output.panic(); updateOutput(); notice(sent ? tr('Sent sustain-off and all-notes-off to the selected external instrument') : tr('No external instrument is connected')) }
  updateOutput()
  const api = {
    updateMidi(midi, inputs = [], lightOutputs = [], reservedInputs = []) {
      access = midi
      pianoInputs = inputs.filter(Boolean)
      const availableOutputs = midi ? [...midi.outputs.values()].filter((port) => port.state !== 'disconnected' && !airwavePort(port) && !lightOutputs.some((light) => light?.id === port.id)) : []
      output.setOutputs(new Map(availableOutputs.map((port) => [port.id, port])))
      fill(outputSelect, availableOutputs, output.status().selectedId)
      updateOutput()
      const taken = new Set([...pianoInputs, ...reservedInputs].filter(Boolean).map(port => port.id))
      const availableInputs = midi ? [...midi.inputs.values()].filter((port) => port.state !== 'disconnected' && !taken.has(port.id)) : []
      const gestures = availableInputs.filter((port) => airwavePort(port) !== 'pedal')
      if (gestureId && !gestures.includes(gesturePort)) { gesture.disconnect(); gestureId = ''; gesturePort = null }
      fill(gestureSelect, gestures, gestureId)
      const next = availableInputs.find((port) => airwavePort(port) === 'pedal') || null
      if (next !== pedalPort) {
        pedal.dispose()
        pedalPort = next
        pedalToggle.checked = false
      }
      pedalRow.hidden = !pedalPort
    },
    send(data) { const ok = output.send(data); if (!ok && output.status().error) updateOutput(); return ok },
    panic() { pedal.release(); return output.panic() },
    airwaveState() {
      const live = access ? [...access.inputs.values()].filter((port) => port.state !== 'disconnected') : []
      return { piano: pianoInputs.some((p) => p.state !== 'disconnected' && /roli piano/i.test([p.manufacturer, p.name].join(' '))),
        expression: live.some((p) => airwavePort(p) === 'expression'), pedal: live.some((p) => airwavePort(p) === 'pedal'),
        sustainEnabled: pedal.active(), receiving: gesture.getState().status === 'receiving' }
    },
    gestureInputId: () => gestureId,
    describe: () => ({ gestureInput: access?.inputs.get(gestureId)?.name, instrumentOutput: access?.outputs.get(output.status().selectedId)?.name }),
    stop() { output.disconnect(); gesture.dispose(); pedal.dispose() }
  }
  window.addEventListener('pagehide', api.stop)
  return api
}
