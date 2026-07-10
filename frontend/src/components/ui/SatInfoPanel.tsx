import { useMemo, useState } from "react"
import { RiFileCopyLine, RiCheckLine } from "@remixicon/react"
import { useCatalog } from "@/hooks/useCatalog"
import { calcOrbitalParams, getCurrentCoords } from "@/lib/orbitalParams"
import type { ParsedSat } from "@/types/satellite"

const ORBIT_TYPE_LABELS: Record<string, string> = {
  LEO: "Низкая (LEO)",
  MEO: "Средняя (MEO)",
  GEO: "Геостационарная (GEO)",
  HEO: "Высокоэллиптическая (HEO)",
  IMP: "Промежуточная (IMP)",
  IGO: "IGO",
  DSO: "Глубокий космос",
}

const OBJECT_TYPE_LABELS: Record<string, string> = {
  PAY: "Полезная нагрузка",
  DEB: "Космический мусор",
  R_B: "Ракетная ступень",
  UNK: "Неизвестно",
}

const STATUS_LABELS: Record<string, string> = {
  "+": "Активный",
  "-": "Неактивный",
  "P": "Частично активный",
  "B": "Резервный",
  "S": "Резервный",
  "X": "Утерян",
  "D": "Сошёл с орбиты",
  "?": "Неизвестно",
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-white/40 text-[10px] uppercase tracking-wider">{label}</span>
      <span className="text-white/90 text-xs font-mono">{value}</span>
    </div>
  )
}

function Toggle({ label, color, checked, onChange }: {
  label: string; color: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between w-full group"
    >
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color, opacity: checked ? 1 : 0.3 }} />
        <span className="text-white/50 text-[11px] font-mono group-hover:text-white/70 transition-colors">{label}</span>
      </div>
      <div className={`relative w-8 h-4 rounded-full transition-colors ${checked ? "bg-white/20" : "bg-white/5"} border ${checked ? "border-white/20" : "border-white/10"}`}>
        <span className={`absolute top-0.5 w-3 h-3 rounded-full transition-all ${checked ? "left-4 bg-white/80" : "left-0.5 bg-white/25"}`} />
      </div>
    </button>
  )
}

export function SatInfoPanel({
  sat, simTime, onClose, onFlyTo, sessionOnly = false, sessionId = null,
  showVisibility, onToggleVisibility, showCoverage, onToggleCoverage,
  soloMode, onToggleSoloMode,
  cameraFollow, onToggleCameraFollow,
}: {
  sat: ParsedSat; simTime: Date; onClose: () => void; onFlyTo: () => void
  sessionOnly?: boolean; sessionId?: string | null
  showVisibility: boolean; onToggleVisibility: () => void
  showCoverage: boolean; onToggleCoverage: () => void
  soloMode: boolean; onToggleSoloMode: () => void
  cameraFollow: boolean; onToggleCameraFollow: () => void
}) {
  const { data, loading } = useCatalog(sat.id, sessionOnly, sessionId)
  const [copied, setCopied] = useState(false)

  function copyName() {
    navigator.clipboard.writeText(sat.name).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  const orbital = useMemo(() => calcOrbitalParams(sat.satrec), [sat])
  const coords = useMemo(() => getCurrentCoords(sat.satrec, simTime), [sat, simTime])

  const apogee = data?.APOGEE != null ? `${data.APOGEE}` : "—"
  const perigee = data?.PERIGEE != null ? `${data.PERIGEE}` : "—"
  const period = data?.PERIOD != null ? data.PERIOD.toFixed(1) : "—"

  return (
    <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-64 pointer-events-auto">
      <div className="bg-black/70 border border-white/10 backdrop-blur-md rounded-xl overflow-hidden shadow-xl">
        <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-3 border-b border-white/10">
          <div>
            <div className="text-[10px] text-white/40 uppercase tracking-widest mb-0.5">
              NORAD #{sat.id}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="text-sm font-mono text-orange-300 font-medium leading-tight">
                {sat.name}
              </div>
              <button
                onClick={copyName}
                title="Копировать название"
                className="w-4 h-4 flex items-center justify-center text-white/25 hover:text-white/60 transition-colors shrink-0"
              >
                {copied
                  ? <RiCheckLine size={14} className="text-green-400" />
                  : <RiFileCopyLine size={14} />
                }
              </button>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/30 hover:text-white/70 transition-colors mt-0.5 shrink-0 text-lg leading-none"
          >
            ×
          </button>
        </div>

        <div className="px-4 py-3 flex flex-col gap-3">
          {loading ? (
            <div className="text-white/30 text-xs font-mono animate-pulse">Загрузка данных…</div>
          ) : (
            <>
              <Row label="Страна / оператор" value={data?.OWNER ?? "—"} />
              <Row
                label="Тип объекта"
                value={OBJECT_TYPE_LABELS[data?.OBJECT_TYPE ?? ""] ?? data?.OBJECT_TYPE ?? "—"}
              />
              <Row
                label="Статус"
                value={STATUS_LABELS[data?.OPS_STATUS_CODE ?? ""] ?? data?.OPS_STATUS_CODE ?? "—"}
              />
              <Row
                label="Тип орбиты"
                value={ORBIT_TYPE_LABELS[data?.ORBIT_TYPE ?? ""] ?? data?.ORBIT_TYPE ?? "—"}
              />
              <div className="border-t border-white/10 pt-3 flex flex-col gap-3">
                <Row label="Высота орбиты" value={`${perigee} – ${apogee} км`} />
                <Row label="Период обращения" value={`${period} мин`} />
                <Row
                  label="Наклонение"
                  value={data?.INCLINATION != null ? `${data.INCLINATION}°` : "—"}
                />
              </div>
              <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
                <span className="text-white/40 text-[10px] uppercase tracking-wider">Текущие координаты</span>
                {coords ? (
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { l: "Широта", v: `${coords.lat}°` },
                      { l: "Долгота", v: `${coords.lon}°` },
                      { l: "Высота", v: `${coords.alt} км` },
                    ].map(({ l, v }) => (
                      <div key={l} className="bg-white/5 rounded-lg px-2 py-1.5 flex flex-col gap-0.5">
                        <span className="text-white/30 text-[9px] uppercase">{l}</span>
                        <span className="text-cyan-300 text-[11px] font-mono leading-tight">{v}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-white/30 text-xs">Недоступно</span>
                )}
              </div>
              {data?.LAUNCH_DATE && (
                <div className="border-t border-white/10 pt-3">
                  <Row label="Дата запуска" value={data.LAUNCH_DATE} />
                </div>
              )}
            </>
          )}
        </div>
        <div className="px-4 pb-4 pt-2 border-t border-white/10 flex flex-col gap-2.5">
          <Toggle
            label="Только этот спутник"
            color="#60a5fa"
            checked={soloMode}
            onChange={onToggleSoloMode}
          />
          <Toggle
            label="Камера следит за спутником"
            color="#c084fc"
            checked={cameraFollow}
            onChange={onToggleCameraFollow}
          />
          <Toggle
            label="Зона радиовидимости"
            color="#00ff99"
            checked={showVisibility}
            onChange={onToggleVisibility}
          />
          <Toggle
            label="Зона покрытия (орбита)"
            color="#ffaa00"
            checked={showCoverage}
            onChange={onToggleCoverage}
          />
          <button
            onClick={onFlyTo}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-orange-400/10 border border-orange-400/25 text-orange-300/80 text-xs font-mono hover:bg-orange-400/20 hover:text-orange-300 hover:border-orange-400/40 transition-colors mt-0.5"
          >
            <svg className="w-3 h-3 shrink-0" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4">
              <circle cx="6" cy="6" r="2"/>
              <path d="M6 1v1.5M6 9.5V11M1 6h1.5M9.5 6H11" strokeLinecap="round"/>
            </svg>
            Показать
          </button>
        </div>
      </div>
    </div>
  )
}
