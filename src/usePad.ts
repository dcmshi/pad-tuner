import { useCallback, useEffect, useRef, useState } from 'react'
import { PadClient } from './pad/padClient'
import { clampValue } from './pad/protocol'
import type { Transport } from './pad/transport'

export type Status = 'idle' | 'connecting' | 'connected'

const same = (a: number[], b: number[]) => a.length === b.length && a.every((value, i) => value === b[i])
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 16))

export function usePad() {
  const [status, setStatus] = useState<Status>('idle')
  const [name, setName] = useState('')
  const [saveUnreliable, setSaveUnreliable] = useState(false)
  const [values, setValues] = useState<number[]>([])
  const [peaks, setPeaks] = useState<number[]>([])
  const [thresholds, setThresholds] = useState<number[]>([])
  const [stored, setStored] = useState<number[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const client = useRef<PadClient | null>(null)
  const wanted = useRef(new Map<number, number>())
  const flushing = useRef<Promise<void> | null>(null)

  const poll = useCallback(async (pad: PadClient) => {
    while (client.current === pad) {
      try {
        const next = await pad.readValues()
        setValues(next)
        setPeaks((old) => next.map((value, i) => Math.max(value, old[i] ?? 0)))
      } catch (reason) {
        if (client.current === pad) {
          setError(message(reason))
          await pad.close()
        }
        return
      }
      await nextFrame()
    }
  }, [])

  const connect = useCallback(
    async (getTransport: () => Transport | Promise<Transport>) => {
      setError('')
      setNotice('')
      setStatus('connecting')
      try {
        const transport = await getTransport()
        const pad = new PadClient(transport)
        pad.onClose = () => {
          if (client.current !== pad) return
          client.current = null
          wanted.current.clear()
          setStatus('idle')
        }
        const current = await pad.connect()
        client.current = pad
        setName(transport.name)
        setSaveUnreliable(transport.saveUnreliable)
        setThresholds(current)
        setStored(current)
        setPeaks([])
        setStatus('connected')
        void poll(pad)
      } catch (reason) {
        setStatus('idle')
        // Closing the browser's port picker isn't an error.
        if (!(reason instanceof DOMException && reason.name === 'NotFoundError')) setError(message(reason))
      }
    },
    [poll],
  )

  /** Dragging makes many changes a second; only the newest one per sensor is sent. */
  const flush = useCallback((): Promise<void> => {
    flushing.current ??= (async () => {
      const pad = client.current
      try {
        while (pad && wanted.current.size > 0) {
          const [sensor, value] = [...wanted.current][0]
          wanted.current.delete(sensor)
          const confirmed = await pad.setThreshold(sensor, value)
          setThresholds(confirmed.map((held, i) => wanted.current.get(i) ?? held))
        }
      } catch (reason) {
        wanted.current.clear()
        setError(message(reason))
        await pad?.readThresholds().then(setThresholds, () => {})
      } finally {
        flushing.current = null
      }
    })()
    return flushing.current
  }, [])

  const setThreshold = useCallback(
    (sensor: number, value: number) => {
      const next = clampValue(value)
      setNotice('')
      setThresholds((old) => old.map((held, i) => (i === sensor ? next : held)))
      wanted.current.set(sensor, next)
      void flush()
    },
    [flush],
  )

  const undo = useCallback(() => stored.forEach((value, sensor) => setThreshold(sensor, value)), [stored, setThreshold])

  const save = useCallback(async () => {
    const pad = client.current
    if (!pad) return
    setError('')
    try {
      await flush()
      const held = await pad.readThresholds()
      const reply = await pad.save()
      if (!same(held, reply)) throw new Error('The pad stored different values. Check the thresholds and save again.')
      setThresholds(reply)
      setStored(reply)
      setNotice('Saved on the pad.')
    } catch (reason) {
      setError(message(reason))
    }
  }, [flush])

  const disconnect = useCallback(() => void client.current?.close(), [])
  const resetPeaks = useCallback(() => setPeaks([]), [])

  useEffect(
    () => () => {
      const pad = client.current
      client.current = null
      void pad?.close()
    },
    [],
  )

  return {
    status, name, saveUnreliable, values, peaks, thresholds, error, notice,
    changed: !same(thresholds, stored),
    connect, disconnect, setThreshold, undo, save, resetPeaks,
  }
}
