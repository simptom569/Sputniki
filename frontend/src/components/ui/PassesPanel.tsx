import { useState } from "react"
import { usePasses, type PassEntry, type SatPassResult } from "@/hooks/usePasses"

const PAGE_SIZE = 20

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  })
}

function fmtDuration(aos: string, los: string): string {
  const sec = Math.round((new Date(los).getTime() - new Date(aos).getTime()) / 1000)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}м ${s}с` : `${s}с`
}

function azDir(az: number): string {
  const dirs = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"]
  return dirs[Math.round(az / 45) % 8]
}

const hasAz = (p: PassEntry) => p.rise_az != null && p.set_az != null

function SinglePassTable({ passes }: { passes: PassEntry[] }) {
  const showAz = passes.some(hasAz)
  return (
    <table className="w-full border-collapse">
      <thead className="sticky top-0 bg-[#0a0a12]">
        <tr className="text-white/30 text-[10px] uppercase tracking-wider">
          <th className="text-left pb-3 font-normal pr-4">Подъём (AOS)</th>
          <th className="text-left pb-3 font-normal pr-4">Заход (LOS)</th>
          <th className="text-right pb-3 font-normal pr-4">Длит.</th>
          <th className="text-right pb-3 font-normal pr-4">Макс. эл.</th>
          {showAz && <>
            <th className="text-right pb-3 font-normal pr-4">Аз. ↑</th>
            <th className="text-right pb-3 font-normal">Аз. ↓</th>
          </>}
        </tr>
      </thead>
      <tbody>
        {passes.map((p, i) => (
          <tr key={i} className={`border-t border-white/5 hover:bg-white/[0.03] transition-colors ${i === 0 ? "text-white" : "text-white/55"}`}>
            <td className="py-2 pr-4 text-green-400/80">{fmtDateTime(p.aos)}</td>
            <td className="py-2 pr-4 text-red-400/70">{fmtDateTime(p.los)}</td>
            <td className="py-2 pr-4 text-right">{fmtDuration(p.aos, p.los)}</td>
            <td className={`py-2 text-right text-yellow-300/80 ${showAz ? "pr-4" : ""}`}>
              {p.max_elevation.toFixed(1)}°
            </td>
            {showAz && <>
              <td className="py-2 pr-4 text-right">{p.rise_az!.toFixed(0)}° {azDir(p.rise_az!)}</td>
              <td className="py-2 text-right">{p.set_az!.toFixed(0)}° {azDir(p.set_az!)}</td>
            </>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function MultiPassTable({ results }: { results: SatPassResult[] }) {
  const [expanded, setExpanded] = useState<number | null>(null)
  const [page, setPage] = useState(0)

  const totalPages = Math.ceil(results.length / PAGE_SIZE)
  const pageResults = results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  function goPage(p: number) {
    setPage(p)
    setExpanded(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 bg-[#0a0a12]">
          <tr className="text-white/30 text-[10px] uppercase tracking-wider">
            <th className="text-left pb-3 font-normal pr-4">Спутник</th>
            <th className="text-left pb-3 font-normal pr-4">Подъём (AOS)</th>
            <th className="text-left pb-3 font-normal pr-4">Заход (LOS)</th>
            <th className="text-right pb-3 font-normal pr-4">Пролётов</th>
            <th className="text-right pb-3 font-normal pr-4">Макс. эл.</th>
            <th className="pb-3 font-normal w-4"></th>
          </tr>
        </thead>
        <tbody>
          {pageResults.map((sat, i) => {
            const globalIdx = page * PAGE_SIZE + i
            const first = sat.passes[0]
            const maxEl = Math.max(...sat.passes.map(p => p.max_elevation))
            const isOpen = expanded === globalIdx
            return (
              <>
                <tr
                  key={`sat-${globalIdx}`}
                  className="border-t border-white/5 hover:bg-white/[0.03] transition-colors cursor-pointer"
                  onClick={() => setExpanded(isOpen ? null : globalIdx)}
                >
                  <td className="py-2 pr-4 text-orange-300/90 font-semibold">{sat.name}</td>
                  <td className="py-2 pr-4 text-green-400/80">{first ? fmtDateTime(first.aos) : "—"}</td>
                  <td className="py-2 pr-4 text-red-400/70">{first ? fmtDateTime(first.los) : "—"}</td>
                  <td className="py-2 pr-4 text-right text-white/60">{sat.passes.length}</td>
                  <td className="py-2 pr-4 text-right text-yellow-300/80">{maxEl.toFixed(1)}°</td>
                  <td className="py-2 text-right text-white/30 text-base leading-none select-none">
                    {isOpen ? "▲" : "▼"}
                  </td>
                </tr>
                {isOpen && sat.passes.map((p, j) => (
                  <tr key={`pass-${globalIdx}-${j}`} className="bg-white/[0.025] border-t border-white/[0.04]">
                    <td className="py-1.5 pl-3 text-white/30 text-[10px]">#{j + 1}</td>
                    <td className="py-1.5 text-green-400/70 text-[11px]">{fmtDateTime(p.aos)}</td>
                    <td className="py-1.5 text-red-400/60 text-[11px]">{fmtDateTime(p.los)}</td>
                    <td className="py-1.5 text-right text-white/50 text-[11px] pr-4">{fmtDuration(p.aos, p.los)}</td>
                    <td className="py-1.5 text-right text-yellow-300/70 text-[11px] pr-4">{p.max_elevation.toFixed(1)}°</td>
                    <td />
                  </tr>
                ))}
              </>
            )
          })}
        </tbody>
      </table>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1 pt-1 pb-1 shrink-0">
          <button
            disabled={page === 0}
            onClick={() => goPage(page - 1)}
            className="px-2.5 py-1 rounded text-white/40 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
          >←</button>

          {Array.from({ length: totalPages }, (_, i) => {
            // Show first, last, and pages around current
            const show = i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1
            const ellipsisBefore = i === 1 && page > 3
            const ellipsisAfter = i === totalPages - 2 && page < totalPages - 4
            if (!show) return null
            return (
              <>
                {ellipsisBefore && <span key={`el-b`} className="text-white/20 px-1">…</span>}
                <button
                  key={i}
                  onClick={() => goPage(i)}
                  className={`w-7 h-7 rounded text-[11px] transition-colors ${
                    page === i
                      ? "bg-white/15 text-white"
                      : "text-white/40 hover:text-white hover:bg-white/10"
                  }`}
                >{i + 1}</button>
                {ellipsisAfter && <span key={`el-a`} className="text-white/20 px-1">…</span>}
              </>
            )
          })}

          <button
            disabled={page === totalPages - 1}
            onClick={() => goPage(page + 1)}
            className="px-2.5 py-1 rounded text-white/40 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
          >→</button>
        </div>
      )}
    </div>
  )
}

export function PassesPanel({
  noradId,
  satName,
  lat,
  lon,
  sessionOnly,
  sessionId,
  onClose,
}: {
  noradId?: number | null
  satName?: string | null
  lat: number
  lon: number
  sessionOnly: boolean
  sessionId: string | null
  onClose: () => void
}) {
  const { data, loading, error } = usePasses({
    lat,
    lon,
    noradId: noradId != null ? String(noradId) : null,
    sessionOnly,
    sessionId,
  })

  const isSingle = noradId != null && noradId !== undefined
  const passes = isSingle
    ? (data?.find(r => String(r.norad_id) === String(noradId))?.passes ?? data?.[0]?.passes ?? [])
    : []
  const results = isSingle ? [] : (data ?? [])
  const totalPasses = isSingle ? passes.length : results.reduce((s, r) => s + r.passes.length, 0)
  const title = isSingle ? satName ?? "" : "Все пролёты"

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-[#0a0a12] border border-white/10 rounded-2xl shadow-2xl text-white font-mono text-xs flex flex-col w-[700px] max-h-[80vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-white/40 shrink-0 text-[11px] uppercase tracking-widest">Пролёты</span>
            <span className="text-orange-300 font-semibold truncate">{title}</span>
          </div>
          <div className="flex items-center gap-4 shrink-0 ml-4">
            <span className="text-white/35 text-[11px]">{lat.toFixed(4)}°, {lon.toFixed(4)}°</span>
            <button
              onClick={onClose}
              className="w-6 h-6 flex items-center justify-center rounded-full text-white/30 hover:text-white hover:bg-white/10 transition-colors"
            >✕</button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4" style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.1) transparent" }}>
          {loading && (
            <div className="text-white/40 animate-pulse py-6 text-center">Вычисление…</div>
          )}
          {error && (
            <div className="text-red-400/80 py-6 text-center">Ошибка: {error}</div>
          )}
          {!loading && !error && totalPasses === 0 && (
            <div className="text-white/40 py-6 text-center">Пролётов не найдено в ближайшие 24 часа</div>
          )}
          {!loading && !error && isSingle && passes.length > 0 && (
            <SinglePassTable passes={passes} />
          )}
          {!loading && !error && !isSingle && results.length > 0 && (
            <MultiPassTable results={results} />
          )}
        </div>

        {/* Footer */}
        {!loading && !error && totalPasses > 0 && (
          <div className="px-5 py-2.5 border-t border-white/5 shrink-0 text-white/25 text-[10px] flex justify-between">
            <span>Ближайшие 24 часа</span>
            <span>
              {!isSingle && `${results.length} спутн. · `}
              {totalPasses} пролёт{totalPasses === 1 ? "" : totalPasses < 5 ? "а" : "ов"}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
