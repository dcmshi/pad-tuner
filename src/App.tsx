import { useRef } from 'react'
import { Lane } from './Lane'
import { demoSensor, SimulatedBoard, SimulatorTransport } from './pad/simulator'
import { serialSupported, WebSerialTransport } from './pad/webSerial'
import { usePad } from './usePad'

// Default pin order in fsr.ino: A0 Left, A1 Down, A2 Up, A3 Right.
const ARROWS = [
  { label: 'Left', angle: -90 },
  { label: 'Down', angle: 180 },
  { label: 'Up', angle: 0 },
  { label: 'Right', angle: 90 },
]

export default function App() {
  const pad = usePad()
  const board = useRef<SimulatedBoard>(null)
  const connected = pad.status === 'connected'
  const canUseSerial = serialSupported()

  const trySimulator = () =>
    pad.connect(() => new SimulatorTransport((board.current ??= new SimulatedBoard()), demoSensor))

  return (
    <main>
      <header>
        <h1>Pad tuner</h1>
        <p role="status">
          {connected ? `${pad.name} connected` : pad.status === 'connecting' ? 'Connecting…' : 'Not connected'}
        </p>
        {connected ? (
          <button onClick={pad.disconnect}>Disconnect</button>
        ) : (
          <>
            <button onClick={trySimulator} disabled={pad.status === 'connecting'}>Try the simulator</button>
            <button className="primary" onClick={() => pad.connect(WebSerialTransport.pick)} disabled={!canUseSerial || pad.status === 'connecting'}>
              Connect pad
            </button>
          </>
        )}
      </header>

      {pad.error && <p className="message error" role="alert">{pad.error}</p>}
      {!canUseSerial && !connected && (
        <p className="message">This browser can’t talk to USB serial devices. Open the page in Chrome or Edge on a computer.</p>
      )}

      {connected ? (
        <>
          <div className="lanes">
            {pad.thresholds.map((threshold, i) => (
              <Lane
                key={i}
                label={pad.thresholds.length === 4 ? ARROWS[i].label : `Sensor ${i}`}
                angle={pad.thresholds.length === 4 ? ARROWS[i].angle : null}
                value={pad.values[i] ?? 0}
                peak={pad.peaks[i] ?? 0}
                threshold={threshold}
                onChange={(value) => pad.setThreshold(i, value)}
              />
            ))}
          </div>
          <footer>
            <p aria-live="polite">
              {pad.changed
                ? 'Changes are live on the pad, but unplugging it will lose them.'
                : pad.notice || 'No changes since connecting.'}
              {pad.saveUnreliable && ' This looks like an RP2040 board: the stock firmware can’t keep saved settings on it.'}
            </p>
            <button onClick={pad.resetPeaks}>Reset peaks</button>
            <button onClick={pad.undo} disabled={!pad.changed}>Undo changes</button>
            <button className="primary" onClick={pad.save}>Save to pad</button>
          </footer>
        </>
      ) : (
        <div className="empty">
          <p>Plug in the pad and close the Arduino serial monitor, then connect. The page starts from the thresholds already on the pad.</p>
        </div>
      )}
    </main>
  )
}
