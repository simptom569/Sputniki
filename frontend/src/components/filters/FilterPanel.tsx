import { useState, useMemo } from "react"
import { Button } from "@/shared/ui/button"
import { CustomSelect } from "./CustomSelect"
import { RangeSlider } from "./RangeSlider"
import { FILTER_DEFAULTS, FILTER_RANGES, ORBIT_TYPE_LABELS, OBJECT_TYPE_LABELS } from "./types"
import type { FilterState } from "./types"
import type { CatalogEntry } from "@/types/satellite"

export function FilterPanel({
  filters, onChange, catalog, loadingCatalog, catalogLoaded, onOpen, totalVisible, totalAll,
}: {
  filters: FilterState
  onChange: (f: FilterState) => void
  catalog: Map<number, CatalogEntry>
  loadingCatalog: boolean
  catalogLoaded: boolean
  onOpen: () => void
  totalVisible: number
  totalAll: number
}) {
  const [open, setOpen] = useState(false)

  function toggle() {
    if (!open) onOpen()
    setOpen(o => !o)
  }

  function set<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    onChange({ ...filters, [key]: value })
  }

  function reset() { onChange(FILTER_DEFAULTS) }

  const isActive = JSON.stringify(filters) !== JSON.stringify(FILTER_DEFAULTS)

  const owners = useMemo(() => {
    const s = new Set<string>()
    catalog.forEach(e => { if (e.OWNER) s.add(e.OWNER) })
    return Array.from(s).sort()
  }, [catalog])

  const objectTypes = useMemo(() => {
    const s = new Set<string>()
    catalog.forEach(e => { if (e.OBJECT_TYPE) s.add(e.OBJECT_TYPE) })
    return Array.from(s).sort()
  }, [catalog])

  const orbitTypes = useMemo(() => {
    const s = new Set<string>()
    catalog.forEach(e => { if (e.ORBIT_TYPE) s.add(e.ORBIT_TYPE) })
    return Array.from(s).sort()
  }, [catalog])

  const labelCls = "text-white/40 text-[10px] uppercase tracking-wider mb-1 block"

  return (
    <div className="flex flex-col items-end gap-2 pointer-events-auto">
      <div className="flex gap-2 items-center">
        {isActive && (
          <button
            onClick={reset}
            className="text-[10px] text-orange-400/80 hover:text-orange-400 font-mono underline"
          >
            сбросить
          </button>
        )}
        <Button
          variant="outline"
          size="sm"
          className={`bg-black/40 border-white/20 text-white hover:bg-white/10 hover:text-white backdrop-blur-sm ${isActive ? "border-orange-400/50 text-orange-300" : ""}`}
          onClick={toggle}
        >
          {open ? "Скрыть фильтры" : "Фильтры"}
          {isActive && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-orange-400 inline-block" />}
        </Button>
      </div>

      {open && (
        <div className="w-72 bg-black/80 border border-white/10 backdrop-blur-md rounded-xl shadow-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex justify-between items-center">
            <span className="text-white/60 text-xs font-mono">
              {loadingCatalog ? "Загрузка каталога…" : `Показано: ${totalVisible} / ${totalAll}`}
            </span>
            {isActive && (
              <button onClick={reset} className="text-[10px] text-orange-400/70 hover:text-orange-400 underline">
                сбросить всё
              </button>
            )}
          </div>

          <div className="px-4 py-3 flex flex-col gap-4 max-h-[80vh] overflow-y-auto">

            <div>
              <label className={labelCls}>Страна / оператор</label>
              <CustomSelect
                value={filters.owner}
                onChange={v => set("owner", v)}
                options={owners.map(o => ({ value: o, label: o }))}
              />
            </div>

            <div>
              <label className={labelCls}>Тип объекта</label>
              <CustomSelect
                value={filters.objectType}
                onChange={v => set("objectType", v)}
                options={objectTypes.map(t => ({ value: t, label: OBJECT_TYPE_LABELS[t] ?? t }))}
              />
            </div>

            <div>
              <label className={labelCls}>Тип орбиты</label>
              <CustomSelect
                value={filters.orbitType}
                onChange={v => set("orbitType", v)}
                options={orbitTypes.map(t => ({ value: t, label: ORBIT_TYPE_LABELS[t] ?? t }))}
              />
            </div>

            <div>
              <label className={labelCls}>Текущая высота (км)</label>
              <RangeSlider
                min={FILTER_RANGES.altMin} max={FILTER_RANGES.altMax} step={50}
                valueMin={filters.altMin} valueMax={filters.altMax}
                onChange={(a, b) => onChange({ ...filters, altMin: a, altMax: b })}
                formatValue={v => v >= FILTER_RANGES.altMax ? "50000+" : String(v)}
              />
            </div>

            <div>
              <label className={labelCls}>Период обращения (мин)</label>
              <RangeSlider
                min={FILTER_RANGES.periodMin} max={FILTER_RANGES.periodMax} step={5}
                valueMin={filters.periodMin} valueMax={filters.periodMax}
                onChange={(a, b) => onChange({ ...filters, periodMin: a, periodMax: b })}
                formatValue={v => v >= FILTER_RANGES.periodMax ? "1500+" : String(v)}
              />
            </div>

            <div>
              <label className={labelCls}>Наклонение (°)</label>
              <RangeSlider
                min={0} max={180} step={1}
                valueMin={filters.incMin} valueMax={filters.incMax}
                onChange={(a, b) => onChange({ ...filters, incMin: a, incMax: b })}
                formatValue={v => `${v}°`}
              />
            </div>

            <div>
              <label className={labelCls}>Дата запуска</label>
              <div className="flex gap-1.5">
                <div className="flex flex-col gap-0.5 flex-1">
                  <span className="text-white/30 text-[9px] uppercase">Год</span>
                  <input
                    type="number" placeholder="любой" min={1957} max={2030}
                    value={filters.launchYear}
                    onChange={e => set("launchYear", e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-md text-white/80 text-xs px-2 py-1.5 focus:outline-none focus:border-orange-400/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div className="flex flex-col gap-0.5 w-12">
                  <span className="text-white/30 text-[9px] uppercase">Мес</span>
                  <input
                    type="number" placeholder="—" min={1} max={12}
                    value={filters.launchMonth}
                    onChange={e => set("launchMonth", e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-md text-white/80 text-xs px-2 py-1.5 focus:outline-none focus:border-orange-400/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div className="flex flex-col gap-0.5 w-12">
                  <span className="text-white/30 text-[9px] uppercase">День</span>
                  <input
                    type="number" placeholder="—" min={1} max={31}
                    value={filters.launchDay}
                    onChange={e => set("launchDay", e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-md text-white/80 text-xs px-2 py-1.5 focus:outline-none focus:border-orange-400/50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  )
}
