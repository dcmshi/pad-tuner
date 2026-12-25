import { command, LineSplitter, parseReply, type ReplyKind } from './protocol'
import type { Transport } from './transport'

interface Pending {
  kind: ReplyKind
  resolve: (numbers: number[]) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

/**
 * Talks to one pad. The board owns the settings: connecting only reads them, and
 * every change is checked against what the board says it now holds.
 */
export class PadClient {
  onClose: () => void = () => {}
  private readonly transport: Transport
  private readonly timeoutMs: number
  private readonly lines = new LineSplitter()
  private pending: Pending | null = null
  private queue: Promise<unknown> = Promise.resolve()

  constructor(transport: Transport, timeoutMs = 1500) {
    this.transport = transport
    this.timeoutMs = timeoutMs
  }

  /** Opens the link and returns the thresholds the board is using. */
  async connect(): Promise<number[]> {
    await this.transport.open({
      onText: (text) => this.lines.push(text).forEach((line) => this.receive(line)),
      onClose: () => {
        this.fail(new Error('The pad was disconnected.'))
        this.onClose()
      },
    })
    try {
      return await this.readThresholds()
    } catch (error) {
      await this.transport.close()
      throw error
    }
  }

  readValues = () => this.request('v', command.values)
  readThresholds = () => this.request('t', command.thresholds)

  async setThreshold(sensor: number, value: number): Promise<number[]> {
    const thresholds = await this.request('t', command.setThreshold(sensor, value))
    if (thresholds[sensor] !== value) throw new Error(`The pad kept ${thresholds[sensor]} instead of ${value}.`)
    return thresholds
  }

  /** Stores the current thresholds on the board. The reply lists what it was asked to store. */
  save = () => this.request('s', command.save)

  close = () => this.transport.close()

  /** One request at a time, so each reply belongs to the command before it. */
  private request(kind: ReplyKind, text: string): Promise<number[]> {
    const run = this.queue.then(
      () =>
        new Promise<number[]>((resolve, reject) => {
          const timer = setTimeout(() => this.fail(new Error('The pad did not answer. Is fsr.ino running on it?')), this.timeoutMs)
          this.pending = { kind, resolve, reject, timer }
          this.transport.write(text).catch((error: Error) => this.fail(error))
        }),
    )
    this.queue = run.catch(() => {})
    return run
  }

  private receive(line: string): void {
    const reply = parseReply(line)
    if (!reply || !this.pending || reply.kind !== this.pending.kind) return
    const { resolve, timer } = this.pending
    clearTimeout(timer)
    this.pending = null
    resolve(reply.numbers)
  }

  private fail(error: Error): void {
    if (!this.pending) return
    const { reject, timer } = this.pending
    clearTimeout(timer)
    this.pending = null
    reject(error)
  }
}
