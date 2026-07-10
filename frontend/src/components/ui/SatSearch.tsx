import { useRef, useState, useMemo, useEffect } from "react"
import { Input } from "@/shared/ui/input"
import type { ParsedSat } from "@/types/satellite"

export function SatSearch({
  sats,
  onSelect,
}: {
  sats: ParsedSat[]
  onSelect: (sat: ParsedSat) => void
}) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const results = useMemo(() => {
    if (!query.trim()) return []
    const q = query.toLowerCase()
    return sats.filter(s => s.name.toLowerCase().includes(q) || String(s.id).includes(q)).slice(0, 8)
  }, [query, sats])

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  return (
    <div ref={ref} className="relative w-72">
      <Input
        value={query}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        placeholder="Поиск спутника…"
        className="bg-black/50 border-white/20 text-white placeholder:text-white/30 backdrop-blur-sm h-8 text-xs font-mono"
      />
      {open && results.length > 0 && (
        <div className="absolute top-full mt-1 left-0 right-0 bg-black/80 border border-white/10 backdrop-blur-sm rounded-lg overflow-hidden z-20">
          {results.map(sat => (
            <button
              key={sat.id}
              className="w-full text-left px-3 py-2 text-xs font-mono text-white/80 hover:bg-white/10 hover:text-cyan-300 transition-colors"
              onMouseDown={e => {
                e.preventDefault()
                onSelect(sat)
                setQuery(sat.name)
                setOpen(false)
              }}
            >
              <span className="truncate block">{sat.name}</span>
              <span className="text-white/30 text-[10px]">#{sat.id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
