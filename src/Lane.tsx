import { useState } from 'react'
import { MAX_VALUE } from './pad/protocol'

interface LaneProps {
  label: string
  angle: number | null
  value: number
  peak: number
  threshold: number
  onChange: (value: number) => void
}

const percent = (value: number) => `${(value / MAX_VALUE) * 100}%`

export function Lane({ label, angle, value, peak, threshold, onChange }: LaneProps) {
  // fsr.ino presses at threshold + 1.
  const pressed = value > threshold
  return (
    <section className={pressed ? 'lane pressed' : 'lane'} aria-label={label}>
      <h2>
        {angle !== null && (
          <svg viewBox="0 0 24 24" aria-hidden="true" style={{ rotate: `${angle}deg` }}>
            <path d="M12 3 21 12h-5.5v9h-7v-9H3z" />
          </svg>
        )}
        {label}
      </h2>
      <div className="meter">
        <div className="fill" style={{ height: percent(value) }} />
        <div className="peak" style={{ bottom: percent(peak) }} />
        <input
          type="range"
          min={0}
          max={MAX_VALUE}
          value={threshold}
          aria-label={`${label} threshold`}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
      </div>
      <dl>
        <div><dt>Now</dt><dd>{value}</dd></div>
        <div><dt>Peak</dt><dd>{peak}</dd></div>
      </dl>
      <label>
        Threshold
        <ThresholdInput value={threshold} onCommit={onChange} />
      </label>
    </section>
  )
}

/** Sends the number on Enter or when leaving the box, so typing 180 never sets the pad to 1 on the way. */
function ThresholdInput({ value, onCommit }: { value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '') onCommit(Number(draft))
    setDraft(null)
  }
  return (
    <input
      type="number"
      min={0}
      max={MAX_VALUE}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
    />
  )
}
