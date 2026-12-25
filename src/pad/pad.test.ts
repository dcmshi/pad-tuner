import { describe, expect, it } from 'vitest'
import { PadClient } from './padClient'
import { command, LineSplitter, parseReply } from './protocol'
import { SimulatedBoard, SimulatorTransport } from './simulator'
import type { TransportEvents } from './transport'

describe('protocol', () => {
  it('parses the three replies and ignores anything else', () => {
    expect(parseReply('t 500 500 480 510')).toEqual({ kind: 't', numbers: [500, 500, 480, 510] })
    expect(parseReply('v 0 -3 12 1023\r')?.numbers).toEqual([0, -3, 12, 1023])
    for (const bad of ['', 't', 'x 1 2', 't 5 abc', '500 500']) expect(parseReply(bad)).toBeNull()
  })

  it('joins replies split across chunks', () => {
    const lines = new LineSplitter()
    expect(lines.push('t 50')).toEqual([])
    expect(lines.push('0 1\r\nv 1')).toEqual(['t 500 1'])
    expect(lines.push(' 2\n')).toEqual(['v 1 2'])
  })

  it('keeps thresholds inside the range the firmware accepts', () => {
    expect(command.setThreshold(3, 180)).toBe('3 180\n')
    expect(command.setThreshold(0, 5000)).toBe('0 1023\n')
    expect(command.setThreshold(0, -4)).toBe('0 0\n')
  })
})

describe('PadClient', () => {
  it('only reads when connecting, so the pad’s own settings are never overwritten', async () => {
    const board = new SimulatedBoard()
    board.eeprom = [310, 320, 330, 340]
    const transport = new SimulatorTransport(board)
    expect(await new PadClient(transport).connect()).toEqual([310, 320, 330, 340])
    expect(transport.received).toEqual(['t'])
  })

  it('keeps changes after a power cycle only once saved', async () => {
    const board = new SimulatedBoard()
    const first = new PadClient(new SimulatorTransport(board))
    await first.connect()
    await first.setThreshold(3, 180)
    await first.close()

    const second = new PadClient(new SimulatorTransport(board))
    expect(await second.connect()).toEqual([500, 500, 500, 500])
    await second.setThreshold(3, 180)
    expect(await second.save()).toEqual([500, 500, 500, 180])
    await second.close()

    expect(await new PadClient(new SimulatorTransport(board)).connect()).toEqual([500, 500, 500, 180])
  })

  it('shows why RP2040 boards need a warning: the save reply looks fine but nothing is kept', async () => {
    const board = new SimulatedBoard(4, false)
    const pad = new PadClient(new SimulatorTransport(board))
    await pad.connect()
    await pad.setThreshold(0, 200)
    expect(await pad.save()).toEqual([200, 500, 500, 500])
    expect(await new PadClient(new SimulatorTransport(board)).connect()).toEqual([500, 500, 500, 500])
  })

  it('matches replies to requests made at the same time', async () => {
    const pad = new PadClient(new SimulatorTransport(new SimulatedBoard(), (sensor) => sensor * 10))
    await pad.connect()
    const [values, set, thresholds] = await Promise.all([pad.readValues(), pad.setThreshold(1, 250), pad.readThresholds()])
    expect(values).toEqual([0, 10, 20, 30])
    expect(set).toEqual([500, 250, 500, 500])
    expect(thresholds).toEqual([500, 250, 500, 500])
  })

  it('reports a silent device, then closes it', async () => {
    let closed = false
    const silent = { name: 'x', saveUnreliable: false, open: async () => {}, write: async () => {}, close: async () => void (closed = true) }
    await expect(new PadClient(silent, 20).connect()).rejects.toThrow('did not answer')
    expect(closed).toBe(true)
  })

  it('fails the request in progress when the cable is pulled', async () => {
    let events!: TransportEvents
    const transport = {
      name: 'x', saveUnreliable: false, close: async () => {},
      open: async (e: TransportEvents) => void (events = e),
      write: async (text: string) => void (text === 't\n' && queueMicrotask(() => events.onText('t 1 2 3 4\n'))),
    }
    const pad = new PadClient(transport)
    await pad.connect()
    const reading = pad.readValues()
    await Promise.resolve()
    setTimeout(() => events.onClose())
    await expect(reading).rejects.toThrow('disconnected')
  })
})
