import { useRef, useState, useEffect } from "react"

export function CustomSelect({
  value, onChange, options, placeholder = "Все",
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open])

  const selected = options.find(o => o.value === value)

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between gap-2 bg-black/40 border rounded-md text-xs px-2.5 py-1.5 transition-colors focus:outline-none cursor-pointer
          ${open ? "border-orange-400/50 text-white/90" : "border-white/10 text-white/70 hover:border-white/25 hover:text-white/90"}`}
      >
        <span className={selected ? "text-white/90" : "text-white/30"}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          className={`w-3 h-3 shrink-0 text-white/30 transition-transform duration-200 ${open ? "rotate-180 text-orange-400/70" : ""}`}
          viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"
        >
          <path d="M2 4l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-[#0a0a14] border border-white/10 rounded-lg shadow-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => { onChange(""); setOpen(false) }}
            className={`w-full text-left text-xs px-3 py-2 transition-colors
              ${value === "" ? "text-orange-300 bg-orange-400/10" : "text-white/40 hover:text-white/70 hover:bg-white/5"}`}
          >
            {placeholder}
          </button>
          <div className="border-t border-white/5 max-h-52 overflow-y-auto">
            {options.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => { onChange(opt.value); setOpen(false) }}
                className={`w-full text-left text-xs px-3 py-2 transition-colors
                  ${value === opt.value
                    ? "text-orange-300 bg-orange-400/10 font-medium"
                    : "text-white/70 hover:text-white hover:bg-white/5"}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
