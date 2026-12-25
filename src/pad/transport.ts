export interface TransportEvents {
  onText: (text: string) => void
  onClose: () => void
}

/** A two-way text link to a pad: a real serial port or the simulator. */
export interface Transport {
  readonly name: string
  /** True when stock firmware is known not to keep saved thresholds on this board. */
  readonly saveUnreliable: boolean
  open(events: TransportEvents): Promise<void>
  write(text: string): Promise<void>
  close(): Promise<void>
}
