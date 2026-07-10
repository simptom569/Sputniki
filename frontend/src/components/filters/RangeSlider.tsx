import { useState, useEffect } from "react"

function EditableValue({
  value, min, max, step, format, onChange,
}: {
  value: number; min: number; max: number; step: number
  format?: (v: number) => string
  onChange: (v: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")

  useEffect(() => {
    if (!editing) setDraft(String(value))
  }, [value, editing])

  function commit() {
    const parsed = Number(draft)
    if (!isNaN(parsed)) {
      onChange(Math.min(max, Math.max(min, Math.round(parsed / step) * step)))
    }
    setEditing(false)
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false) }}
        className="w-12 bg-black/60 border border-orange-400/50 rounded px-1 py-0 text-[10px] font-mono text-orange-300 focus:outline-none text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
    )
  }

  return (
    <span
      onClick={() => { setDraft(String(value)); setEditing(true) }}
      className="text-[10px] font-mono text-white/40 cursor-text hover:text-white/70 transition-colors"
      title="Нажмите для редактирования"
    >
      {format ? format(value) : value}
    </span>
  )
}

export function RangeSlider({
  min, max, valueMin, valueMax, step = 1,
  onChange, formatValue,
}: {
  min: number; max: number
  valueMin: number; valueMax: number
  step?: number
  onChange: (vMin: number, vMax: number) => void
  formatValue?: (v: number) => string
}) {
  const pct = (v: number) => ((v - min) / (max - min)) * 100

  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-5 flex items-center">
        <div className="absolute inset-x-0 h-1 rounded bg-white/10" />
        <div
          className="absolute h-1 rounded bg-orange-400"
          style={{ left: `${pct(valueMin)}%`, right: `${100 - pct(valueMax)}%` }}
        />
        <input
          type="range" min={min} max={max} step={step} value={valueMin}
          onChange={e => {
            const v = Number(e.target.value)
            onChange(Math.min(v, valueMax - step), valueMax)
          }}
          className="range-thumb absolute inset-x-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-orange-400 [&::-moz-range-thumb]:cursor-pointer"
        />
        <input
          type="range" min={min} max={max} step={step} value={valueMax}
          onChange={e => {
            const v = Number(e.target.value)
            onChange(valueMin, Math.max(v, valueMin + step))
          }}
          className="range-thumb absolute inset-x-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-orange-400 [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-orange-400 [&::-moz-range-thumb]:cursor-pointer"
        />
      </div>
      <div className="flex justify-between">
        <EditableValue
          value={valueMin} min={min} max={valueMax - step} step={step}
          format={formatValue}
          onChange={v => onChange(v, valueMax)}
        />
        <EditableValue
          value={valueMax} min={valueMin + step} max={max} step={step}
          format={formatValue}
          onChange={v => onChange(valueMin, v)}
        />
      </div>
    </div>
  )
}
