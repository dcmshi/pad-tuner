import { LineSplitter, MAX_VALUE } from './protocol'
import type { Transport, TransportEvents } from './transport'

const DEFAULT_THRESHOLD = 500

/** Stands in for the board: what survives when the USB cable is pulled. */
export class SimulatedBoard {
  eeprom: number[] | null = null
  readonly sensors: number
  readonly keepsSaves: boolean

  constructor(sensors = 4, keepsSaves = true) {
    this.sensors = sensors
    this.keepsSaves = keepsSaves
  }
}

/** Behaves like fsr.ino over serial. Opening it is a power-on: thresholds load from EEPROM. */
export class SimulatorTransport implements Transport {
  readonly name = 'Simulator'
  readonly saveUnreliable: boolean
  readonly received: string[] = []
  thresholds: number[]
  private readonly board: SimulatedBoard
  private readonly readSensor: (sensor: number) => number
  private readonly lines = new LineSplitter()
  private events?: TransportEvents

  constructor(board: SimulatedBoard, readSensor: (sensor: number) => number = () => 0) {
    this.board = board
    this.readSensor = readSensor
    this.saveUnreliable = !board.keepsSaves
    this.thresholds = board.eeprom?.slice() ?? Array(board.sensors).fill(DEFAULT_THRESHOLD)
  }

  async open(events: TransportEvents): Promise<void> {
    this.events = events
  }

  async write(text: string): Promise<void> {
    if (!this.events) throw new Error('The pad is not connected.')
    for (const line of this.lines.push(text)) this.handle(line)
  }

  async close(): Promise<void> {
    const events = this.events
    this.events = undefined
    events?.onClose()
  }

  private handle(line: string): void {
    this.received.push(line)
    const first = line[0]?.toLowerCase()
    if (first === 'v') this.reply('v', this.thresholds.map((_, sensor) => this.readSensor(sensor)))
    else if (first === 't') this.reply('t', this.thresholds)
    else if (first === 's') {
      if (this.board.keepsSaves) this.board.eeprom = this.thresholds.slice()
      this.reply('s', this.thresholds)
    } else {
      // Like the firmware, bad sensor numbers and out-of-range values get no reply.
      const match = /^(\d+) (-?\d+)$/.exec(line)
      if (!match) return
      const [sensor, value] = [Number(match[1]), Number(match[2])]
      if (sensor >= this.thresholds.length || value < 0 || value > MAX_VALUE) return
      this.thresholds[sensor] = value
      this.reply('t', this.thresholds)
    }
  }

  private reply(kind: string, numbers: number[]): void {
    const text = `${kind} ${numbers.join(' ')}\n`
    queueMicrotask(() => this.events?.onText(text))
  }
}

/** Made-up steps for trying the page without a pad: a resting level, noise and a press now and then. */
export function demoSensor(sensor: number, now = performance.now()): number {
  const phase = (now / 1000 + sensor * 0.45) % 1.8
  const press = phase < 0.28 ? Math.sin((phase / 0.28) * Math.PI) * (640 + sensor * 45) : 0
  return Math.round(Math.min(MAX_VALUE, 70 + sensor * 22 + press + Math.random() * 10))
}
