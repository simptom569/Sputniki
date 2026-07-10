import { useRef, useState, useEffect } from "react"

const MONTHS = ["Янв","Фев","Мар","Апр","Май","Июн","Июл","Авг","Сен","Окт","Ноя","Дек"]
const DAYS = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"]

export function DateTimePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const pad = (n: number, l = 2) => String(n).padStart(l, "0")

  const [y, setY] = useState(String(value.getFullYear()))
  const [mo, setMo] = useState(pad(value.getMonth() + 1))
  const [d, setD] = useState(pad(value.getDate()))
  const [h, setH] = useState(pad(value.getHours()))
  const [mi, setMi] = useState(pad(value.getMinutes()))
  const [s, setS] = useState(pad(value.getSeconds()))

  useEffect(() => {
    if (!open) {
      setY(String(value.getFullYear()))
      setMo(pad(value.getMonth() + 1))
      setD(pad(value.getDate()))
      setH(pad(value.getHours()))
      setMi(pad(value.getMinutes()))
      setS(pad(value.getSeconds()))
    }
  }, [value, open])

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open])

  function commit() {
    const nd = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
    if (!isNaN(nd.getTime())) onChange(nd)
    setOpen(false)
  }

  const fieldCls = "w-full bg-black/40 border border-white/10 rounded text-white/80 text-xs px-1.5 py-1 text-center focus:outline-none focus:border-orange-400/50 tabular-nums"
  const labelCls = "text-white/30 text-[9px] uppercase tracking-wide text-center block mb-0.5"

  const [calYear, setCalYear] = useState(value.getFullYear())
  const [calMonth, setCalMonth] = useState(value.getMonth())

  function calDays() {
    const first = new Date(calYear, calMonth, 1).getDay()
    const startOffset = (first + 6) % 7
    const total = new Date(calYear, calMonth + 1, 0).getDate()
    return { startOffset, total }
  }
  const { startOffset, total } = calDays()

  const selectedDay = Number(d)
  const selectedMonth = Number(mo) - 1
  const selectedYear = Number(y)

  function selectDay(day: number) {
    setD(pad(day))
    setMo(pad(calMonth + 1))
    setY(String(calYear))
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center gap-2 bg-white/5 border rounded-lg text-xs px-2.5 py-1.5 transition-colors focus:outline-none
          ${open ? "border-orange-400/40 text-white/90" : "border-white/10 text-white/70 hover:border-white/20"}`}
      >
        <svg className="w-3 h-3 text-white/30 shrink-0" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="1" y="2" width="10" height="9" rx="1.5"/>
          <path d="M1 5h10M4 1v2M8 1v2"/>
        </svg>
        <span className="font-mono tabular-nums">
          {pad(value.getDate())}.{pad(value.getMonth()+1)}.{value.getFullYear()} {pad(value.getHours())}:{pad(value.getMinutes())}:{pad(value.getSeconds())}
        </span>
        <svg className={`w-3 h-3 text-white/20 ml-auto shrink-0 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2 4l4 4 4-4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>

      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-80 bg-[#0a0a14] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50">
          <div className="px-3 pt-3 pb-2">
            <div className="flex items-center justify-between mb-2">
              <button
                onClick={() => { const p = new Date(calYear, calMonth - 1); setCalYear(p.getFullYear()); setCalMonth(p.getMonth()) }}
                className="w-6 h-6 flex items-center justify-center rounded hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
              >
                <svg viewBox="0 0 8 12" fill="currentColor" className="w-2 h-3"><path d="M7 1L1 6l6 5V1z"/></svg>
              </button>
              <span className="text-white/70 text-xs font-mono">{MONTHS[calMonth]} {calYear}</span>
              <button
                onClick={() => { const n = new Date(calYear, calMonth + 1); setCalYear(n.getFullYear()); setCalMonth(n.getMonth()) }}
                className="w-6 h-6 flex items-center justify-center rounded hover:bg-white/10 text-white/40 hover:text-white/80 transition-colors"
              >
                <svg viewBox="0 0 8 12" fill="currentColor" className="w-2 h-3"><path d="M1 1l6 5-6 5V1z"/></svg>
              </button>
            </div>
            <div className="grid grid-cols-7 mb-1">
              {DAYS.map(dd => (
                <div key={dd} className="text-center text-[9px] text-white/25 font-mono py-0.5">{dd}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-0.5">
              {Array.from({ length: startOffset }).map((_, i) => <div key={`e${i}`} />)}
              {Array.from({ length: total }).map((_, i) => {
                const day = i + 1
                const isSelected = day === selectedDay && calMonth === selectedMonth && calYear === selectedYear
                const isToday = day === new Date().getDate() && calMonth === new Date().getMonth() && calYear === new Date().getFullYear()
                return (
                  <button
                    key={day}
                    onClick={() => selectDay(day)}
                    className={`h-6 w-full rounded text-[11px] font-mono transition-colors
                      ${isSelected ? "bg-orange-400/25 text-orange-300 font-medium" :
                        isToday ? "text-orange-400/60 hover:bg-white/8" :
                        "text-white/50 hover:bg-white/8 hover:text-white/90"}`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="border-t border-white/8 px-3 py-2.5 flex flex-col gap-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className={labelCls}>Год</span>
                <input className={fieldCls} value={y} onChange={e => setY(e.target.value)} maxLength={4}/>
              </div>
              <div>
                <span className={labelCls}>Месяц</span>
                <input className={fieldCls} value={mo} onChange={e => setMo(e.target.value)} maxLength={2}/>
              </div>
              <div>
                <span className={labelCls}>День</span>
                <input className={fieldCls} value={d} onChange={e => setD(e.target.value)} maxLength={2}/>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className={labelCls}>Часы</span>
                <input className={fieldCls} value={h} onChange={e => setH(e.target.value)} maxLength={2}/>
              </div>
              <div>
                <span className={labelCls}>Мин</span>
                <input className={fieldCls} value={mi} onChange={e => setMi(e.target.value)} maxLength={2}/>
              </div>
              <div>
                <span className={labelCls}>Сек</span>
                <input className={fieldCls} value={s} onChange={e => setS(e.target.value)} maxLength={2}/>
              </div>
            </div>
            <button
              onClick={commit}
              className="w-full py-1.5 rounded-lg bg-orange-400/15 border border-orange-400/30 text-orange-300 text-xs font-mono hover:bg-orange-400/25 transition-colors"
            >
              Применить
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
