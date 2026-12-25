/** Text protocol of teejusb's fsr.ino: one command per line, one line back. */
export const MAX_VALUE = 1023

export type ReplyKind = 'v' | 't' | 's'
export interface Reply {
  kind: ReplyKind
  numbers: number[]
}

export const command = {
  values: 'v\n',
  thresholds: 't\n',
  save: 's\n',
  /** The firmware answers with the full threshold list ("t ..."). Sensors count from 0. */
  setThreshold: (sensor: number, value: number) => `${sensor} ${clampValue(value)}\n`,
}

export function clampValue(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(MAX_VALUE, Math.max(0, Math.round(value)))
}

/** Returns null for anything that isn't a complete, well-formed reply. */
export function parseReply(line: string): Reply | null {
  const match = /^([vts])((?: -?\d+)+)$/.exec(line.trim())
  if (!match) return null
  return { kind: match[1] as ReplyKind, numbers: match[2].trim().split(' ').map(Number) }
}

/** Serial data arrives in arbitrary chunks; this hands back whole lines. */
export class LineSplitter {
  private rest = ''

  push(chunk: string): string[] {
    const parts = (this.rest + chunk).split('\n')
    this.rest = parts.pop() ?? ''
    return parts.map((part) => part.replace(/\r$/, '')).filter(Boolean)
  }
}
