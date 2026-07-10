import { useState, useMemo } from "react"
import type { CatalogEntry, ParsedSat } from "@/types/satellite"

type GroupField = "OWNER" | "OBJECT_TYPE" | "ORBIT_TYPE"
type Tab = "groups" | "compare"

interface Props {
  open: boolean
  onClose: () => void
  catalog: Map<number, CatalogEntry>
  catalogLoaded: boolean
  sats: ParsedSat[]
}

interface GroupStats {
  key: string
  count: number
  perigeeMin: number
  apogeeMax: number
  inclinationMin: number
  inclinationMax: number
  periodMin: number
  periodMax: number
  entries: CatalogEntry[]
}

const FIELD_LABELS: Record<GroupField, string> = {
  OWNER: "Владелец",
  OBJECT_TYPE: "Тип объекта",
  ORBIT_TYPE: "Тип орбиты",
}

function buildGroups(
  sats: ParsedSat[],
  catalog: Map<number, CatalogEntry>,
  field: GroupField
): GroupStats[] {
  const map = new Map<string, CatalogEntry[]>()

  for (const sat of sats) {
    const entry = catalog.get(sat.id)
    if (!entry) continue
    const key = entry[field] ?? "—"
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(entry)
  }

  const result: GroupStats[] = []

  for (const [key, entries] of map.entries()) {
    let perigeeMin = Infinity
    let apogeeMax = -Infinity
    let inclinationMin = Infinity
    let inclinationMax = -Infinity
    let periodMin = Infinity
    let periodMax = -Infinity

    for (const e of entries) {
      if (e.PERIGEE != null && isFinite(e.PERIGEE) && e.PERIGEE < perigeeMin) perigeeMin = e.PERIGEE
      if (e.APOGEE != null && isFinite(e.APOGEE) && e.APOGEE > apogeeMax) apogeeMax = e.APOGEE
      if (e.INCLINATION != null && isFinite(e.INCLINATION)) {
        if (e.INCLINATION < inclinationMin) inclinationMin = e.INCLINATION
        if (e.INCLINATION > inclinationMax) inclinationMax = e.INCLINATION
      }
      if (e.PERIOD != null && isFinite(e.PERIOD)) {
        if (e.PERIOD < periodMin) periodMin = e.PERIOD
        if (e.PERIOD > periodMax) periodMax = e.PERIOD
      }
    }

    result.push({ key, count: entries.length, perigeeMin, apogeeMax, inclinationMin, inclinationMax, periodMin, periodMax, entries })
  }

  result.sort((a, b) => b.count - a.count)
  return result
}

function fmt(v: number | null | undefined, decimals = 0): string {
  if (v == null || !isFinite(v)) return "—"
  return v.toFixed(decimals)
}

function SatList({ entries }: { entries: CatalogEntry[] }) {
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? entries : entries.slice(0, 50)

  return (
    <div className="border-t border-white/[0.06]">
      <table className="w-full border-collapse font-mono text-xs">
        <thead>
          <tr className="bg-white/[0.03]">
            <th className="text-left px-5 py-1.5 text-white/30 text-[10px] uppercase font-normal w-20">NORAD</th>
            <th className="text-left px-3 py-1.5 text-white/30 text-[10px] uppercase font-normal">Название</th>
            <th className="text-right px-3 py-1.5 text-white/30 text-[10px] uppercase font-normal">Апогей</th>
            <th className="text-right px-5 py-1.5 text-white/30 text-[10px] uppercase font-normal">Наклон.</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((e, i) => (
            <tr key={e.NORAD_CAT_ID} className={`border-t border-white/[0.04] ${i % 2 === 1 ? "bg-white/[0.015]" : ""}`}>
              <td className="px-5 py-1 text-white/35">{e.NORAD_CAT_ID}</td>
              <td className="px-3 py-1 text-white/65 max-w-[220px] truncate">{e.OBJECT_NAME}</td>
              <td className="px-3 py-1 text-white/50 text-right">{fmt(e.APOGEE)} км</td>
              <td className="px-5 py-1 text-white/50 text-right">{fmt(e.INCLINATION, 1)}°</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!showAll && entries.length > 50 && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full py-1.5 text-[11px] text-white/35 hover:text-white/60 transition-colors border-t border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.04]"
        >
          Показать ещё ({entries.length - 50})
        </button>
      )}
    </div>
  )
}

export function GroupingPanel({ open, onClose, catalog, catalogLoaded, sats }: Props) {
  const [field, setField] = useState<GroupField>("OWNER")
  const [tab, setTab] = useState<Tab>("groups")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [expanded, setExpanded] = useState<string | null>(null)

  const groups = useMemo(
    () => (catalogLoaded ? buildGroups(sats, catalog, field) : []),
    [sats, catalog, field, catalogLoaded]
  )

  const selectedGroups = useMemo(
    () => groups.filter(g => selected.has(g.key)),
    [groups, selected]
  )

  function toggleField(f: GroupField) {
    setField(f)
    setSelected(new Set())
    setExpanded(null)
  }

  function toggleGroup(key: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(key)) { next.delete(key); if (expanded === key) setExpanded(null) }
      else next.add(key)
      return next
    })
  }

  if (!open) return null

  const tabCls = (t: Tab) =>
    `px-4 py-2 text-xs font-mono transition-colors border-b-2 ${
      tab === t
        ? "border-white/50 text-white/90"
        : "border-transparent text-white/35 hover:text-white/60"
    }`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-[#0a0a12] border border-white/10 rounded-2xl shadow-2xl text-white font-mono text-xs flex flex-col w-[700px] max-h-[80vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
          <span className="text-white/40 text-[11px] uppercase tracking-widest">Группировки спутников</span>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center rounded-full text-white/30 hover:text-white hover:bg-white/10 transition-colors"
          >✕</button>
        </div>

        {/* Field selector + tabs */}
        <div className="flex items-center justify-between px-5 pt-3 pb-0 shrink-0 border-b border-white/[0.06]">
          <div className="flex gap-1">
            {(Object.keys(FIELD_LABELS) as GroupField[]).map(f => (
              <button
                key={f}
                onClick={() => toggleField(f)}
                className={`px-2.5 py-1 rounded text-[11px] transition-colors border mb-2 ${
                  field === f
                    ? "bg-white/10 border-white/20 text-white/90"
                    : "bg-transparent border-white/10 text-white/35 hover:text-white/65 hover:border-white/20"
                }`}
              >
                {FIELD_LABELS[f]}
              </button>
            ))}
          </div>
          <div className="flex">
            <button className={tabCls("groups")} onClick={() => setTab("groups")}>
              Группы {groups.length > 0 && <span className="text-white/25 ml-1">({groups.length})</span>}
            </button>
            <button className={tabCls("compare")} onClick={() => setTab("compare")}>
              Сравнение
              {selected.size > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-violet-400/20 text-violet-300 text-[10px]">
                  {selected.size}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className="overflow-y-auto flex-1"
          style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.1) transparent" }}
        >
          {!catalogLoaded ? (
            <div className="py-10 text-center text-white/30 animate-pulse">Загрузка каталога…</div>
          ) : tab === "groups" ? (
            <div className="divide-y divide-white/[0.05]">
              {groups.map(g => (
                <div key={g.key}>
                  <div className="flex items-center gap-3 px-5 py-2.5 hover:bg-white/[0.025] transition-colors">
                    <input
                      type="checkbox"
                      checked={selected.has(g.key)}
                      onChange={() => toggleGroup(g.key)}
                      className="accent-violet-400 cursor-pointer shrink-0"
                    />
                    <button
                      onClick={() => setExpanded(prev => prev === g.key ? null : g.key)}
                      className="flex-1 text-left flex items-center gap-2 min-w-0"
                    >
                      <span className={`truncate transition-colors ${selected.has(g.key) ? "text-white/85" : "text-white/55"}`}>
                        {g.key || "—"}
                      </span>
                      <span className="text-white/25 shrink-0 text-[11px]">({g.count})</span>
                      <span className="text-white/20 text-[10px] ml-auto shrink-0">
                        {expanded === g.key ? "▲" : "▼"}
                      </span>
                    </button>
                  </div>
                  {expanded === g.key && <SatList entries={g.entries} />}
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-4">
              {selectedGroups.length === 0 ? (
                <div className="py-8 text-center text-white/25">
                  Выберите группировки на вкладке «Группы»
                </div>
              ) : (
                <>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="text-white/30 text-[10px] uppercase tracking-wider">
                        <th className="text-left pb-3 font-normal pr-4">{FIELD_LABELS[field]}</th>
                        <th className="text-right pb-3 font-normal pr-4">Кол-во</th>
                        <th className="text-right pb-3 font-normal pr-4 whitespace-nowrap">Высота мин–макс</th>
                        <th className="text-right pb-3 font-normal pr-4 whitespace-nowrap">Наклонение мин–макс</th>
                        <th className="text-right pb-3 font-normal whitespace-nowrap">Период мин–макс</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedGroups.map((g, i) => (
                        <>
                          <tr
                            key={g.key}
                            onClick={() => setExpanded(prev => prev === g.key ? null : g.key)}
                            className={`border-t border-white/5 cursor-pointer transition-colors ${
                              expanded === g.key ? "bg-white/[0.05]" : i % 2 === 1 ? "bg-white/[0.02] hover:bg-white/[0.04]" : "hover:bg-white/[0.03]"
                            }`}
                          >
                            <td className="py-2 pr-4 text-orange-300/80 font-semibold max-w-[160px] truncate">{g.key || "—"}</td>
                            <td className="py-2 pr-4 text-right text-white/60">{g.count}</td>
                            <td className="py-2 pr-4 text-right text-white/60 whitespace-nowrap">
                              {fmt(g.perigeeMin)}–{fmt(g.apogeeMax)} км
                            </td>
                            <td className="py-2 pr-4 text-right text-white/60 whitespace-nowrap">
                              {fmt(g.inclinationMin, 1)}–{fmt(g.inclinationMax, 1)}°
                            </td>
                            <td className="py-2 text-right text-white/60 whitespace-nowrap">
                              {fmt(g.periodMin, 1)}–{fmt(g.periodMax, 1)} мин
                            </td>
                          </tr>
                          {expanded === g.key && (
                            <tr key={`${g.key}-detail`}>
                              <td colSpan={5} className="p-0">
                                <SatList entries={g.entries} />
                              </td>
                            </tr>
                          )}
                        </>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {catalogLoaded && (
          <div className="px-5 py-2.5 border-t border-white/5 shrink-0 text-white/25 text-[10px] flex justify-between">
            <span>Группировка по: {FIELD_LABELS[field]}</span>
            <span>{groups.length} групп · {sats.length} спутников</span>
          </div>
        )}
      </div>
    </div>
  )
}
