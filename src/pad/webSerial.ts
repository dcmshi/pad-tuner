import type { Transport, TransportEvents } from './transport'

// Boards from these makers are usually RP2040 based. Stock fsr.ino never calls
// EEPROM.begin()/commit(), which those need, so "s" replies but nothing is kept.
const RP2040_VENDORS = new Set([0x2e8a, 0x239a, 0x2886])

export const serialSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator

export class WebSerialTransport implements Transport {
  readonly name = 'Pad'
  readonly saveUnreliable: boolean
  private readonly port: SerialPort
  private reader?: ReadableStreamDefaultReader<Uint8Array>
  private readLoop?: Promise<void>
  private closing = false

  constructor(port: SerialPort) {
    this.port = port
    this.saveUnreliable = RP2040_VENDORS.has(port.getInfo().usbVendorId ?? -1)
  }

  /** Must be called from a click: the browser shows its own port picker. */
  static async pick(): Promise<WebSerialTransport> {
    return new WebSerialTransport(await navigator.serial.requestPort())
  }

  async open(events: TransportEvents): Promise<void> {
    await this.port.open({ baudRate: 115200 })
    this.readLoop = this.read(events)
  }

  private async read(events: TransportEvents): Promise<void> {
    const decoder = new TextDecoder()
    try {
      // A recoverable error ends the current reader but leaves port.readable set.
      while (this.port.readable && !this.closing) {
        this.reader = this.port.readable.getReader()
        try {
          for (;;) {
            const { value, done } = await this.reader.read()
            if (done) break
            events.onText(decoder.decode(value, { stream: true }))
          }
        } catch {
          // Unplugged or a framing error: the loop condition decides which.
        } finally {
          this.reader.releaseLock()
        }
      }
    } finally {
      events.onClose()
    }
  }

  async write(text: string): Promise<void> {
    if (!this.port.writable) throw new Error('The pad is not connected.')
    const writer = this.port.writable.getWriter()
    try {
      await writer.write(new TextEncoder().encode(text))
    } finally {
      writer.releaseLock()
    }
  }

  async close(): Promise<void> {
    this.closing = true
    await this.reader?.cancel().catch(() => {})
    await this.readLoop
    await this.port.close().catch(() => {})
  }
}
