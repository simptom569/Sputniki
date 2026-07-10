import { useRef, useState, useEffect, useMemo, useCallback } from "react"
import { Canvas } from "@react-three/fiber"
import * as satellite from "satellite.js"
import { Button } from "@/shared/ui/button"
import { useSatellites } from "@/hooks/useSatellites"
import { useCatalogBulk } from "@/hooks/useCatalogBulk"
import { useSession } from "@/hooks/useSession"
import { tleToXYZ } from "@/lib/coords"
import { Scene } from "@/components/globe/Scene"
import { Earth2D } from "@/components/map/Earth2D"
import { SatSearch } from "@/components/ui/SatSearch"
import { SatInfoPanel } from "@/components/ui/SatInfoPanel"
import { FilterPanel } from "@/components/filters/FilterPanel"
import { TimeControl, SPEEDS } from "@/components/time/TimeControl"
import { TleUploadPanel } from "@/components/upload/TleUploadPanel"
import { PassesPanel } from "@/components/ui/PassesPanel"
import { GroupingPanel } from "@/components/groups/GroupingPanel"
import { FILTER_DEFAULTS, FILTER_RANGES } from "@/components/filters/types"
import type { FilterState } from "@/components/filters/types"
import * as THREE from "three"
import type { ParsedSat } from "@/types/satellite"
import { threePointToLatLon } from "@/lib/passes"

function HudRow({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-white/50 text-[11px]">
      <span className="text-[10px] opacity-60 w-3.5 text-center shrink-0">{icon}</span>
      <span>{text}</span>
    </div>
  )
}


export function Earth3D() {
  const [mode, setMode] = useState<"3d" | "2d">("3d")
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [flyToTarget, setFlyToTarget] = useState<THREE.Vector3 | null>(null)
  const [scrollToSat, setScrollToSat] = useState<ParsedSat | null>(null)
  const [filters, setFilters] = useState<FilterState>(FILTER_DEFAULTS)
  const [deferredFilters, setDeferredFilters] = useState<FilterState>(FILTER_DEFAULTS)
  const filterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next)
    if (filterTimerRef.current) clearTimeout(filterTimerRef.current)
    filterTimerRef.current = setTimeout(() => setDeferredFilters(next), 300)
  }, [])
  const [simTime, setSimTime] = useState<Date>(() => new Date())
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [showVisibility, setShowVisibility] = useState(true)
  const [showCoverage, setShowCoverage] = useState(true)
  const [soloMode, setSoloMode] = useState(false)
  const [cameraFollow, setCameraFollow] = useState(false)
  const [groupingOpen, setGroupingOpen] = useState(false)
  const [passesPoint, setPassesPoint] = useState<{ lat: number; lon: number } | null>(null)
  const [passesPointVec, setPassesPointVec] = useState<THREE.Vector3 | null>(null)
  // true = показывать только загруженные спутники; false = все дефолтные
  const [sessionOnly, setSessionOnly] = useState(false)
  const speedRef = useRef(speed)
  speedRef.current = speed
  const directionRef = useRef(direction)
  directionRef.current = direction

  const { sessionId, sessionSats, loadingSession, uploadFile, uploadText, clearSession } = useSession()
  const { satellites: allSats, loading, total } = useSatellites()
  const { catalog, loadingCatalog, catalogLoaded, loadAll, resetSessionCache } = useCatalogBulk()

  // When session appears (after upload or restore), auto-switch to sessionOnly
  const prevSessionLen = useRef(sessionSats.length)
  useEffect(() => {
    if (sessionSats.length > 0 && prevSessionLen.current === 0) {
      setSessionOnly(true)
    }
    if (sessionSats.length === 0 && prevSessionLen.current > 0) {
      setSessionOnly(false)
    }
    prevSessionLen.current = sessionSats.length
  }, [sessionSats.length])

  // When session is cleared, reset session catalog cache
  const prevSessionId = useRef(sessionId)
  useEffect(() => {
    if (prevSessionId.current !== null && sessionId === null) {
      resetSessionCache()
    }
    prevSessionId.current = sessionId
  }, [sessionId])

  // Auto-load catalog right after all satellites finish loading
  useEffect(() => {
    if (!loading && !catalogLoaded && !loadingCatalog) {
      loadAll(sessionOnly && !!sessionId, sessionId)
    }
  }, [loading])

  // When sessionOnly mode switches and catalog was already loaded, reload it for the new mode
  const prevSessionOnly = useRef(sessionOnly)
  useEffect(() => {
    if (prevSessionOnly.current === sessionOnly) return
    prevSessionOnly.current = sessionOnly
    if (catalogLoaded) {
      loadAll(sessionOnly && !!sessionId, sessionId)
    }
  }, [sessionOnly])

  useEffect(() => {
    if (!playing) return
    const interval = setInterval(() => {
      setSimTime(t => new Date(t.getTime() + directionRef.current * speedRef.current * 100))
    }, 100)
    return () => clearInterval(interval)
  }, [playing])

  // Active satellite list depending on mode
  const sats = useMemo(() => {
    if (sessionOnly && sessionSats.length > 0) return sessionSats
    return allSats
  }, [sessionOnly, sessionSats, allSats])

  const selectedSat = useMemo(() => sats.find(s => s.id === selectedId) ?? null, [sats, selectedId])

  const filteredSats = useMemo(() => {
    const f = deferredFilters
    const now = new Date()
    const altActive = f.altMin !== FILTER_RANGES.altMin || f.altMax !== FILTER_RANGES.altMax

    return sats.filter(sat => {
      const cat = catalog.get(sat.id)

      if (catalogLoaded) {
        if (f.owner && cat?.OWNER !== f.owner) return false
        if (f.objectType && cat?.OBJECT_TYPE !== f.objectType) return false
        if (f.orbitType && cat?.ORBIT_TYPE !== f.orbitType) return false

        if (cat?.LAUNCH_DATE && (f.launchYear || f.launchMonth || f.launchDay)) {
          const parts = cat.LAUNCH_DATE.split("-")
          const [ly, lm, ld] = parts
          if (f.launchYear && ly !== f.launchYear.padStart(4, "0")) return false
          if (f.launchMonth && lm !== f.launchMonth.padStart(2, "0")) return false
          if (f.launchDay && ld !== f.launchDay.padStart(2, "0")) return false
        } else if (!cat?.LAUNCH_DATE && (f.launchYear || f.launchMonth || f.launchDay)) {
          return false
        }

        if (cat?.PERIOD != null) {
          if (cat.PERIOD < f.periodMin || cat.PERIOD > f.periodMax) return false
        }

        if (cat?.INCLINATION != null) {
          if (cat.INCLINATION < f.incMin || cat.INCLINATION > f.incMax) return false
        }
      }

      if (altActive) {
        const posVel = satellite.propagate(sat.satrec, now)
        if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return false
        const p = posVel.position as satellite.EciVec3<number>
        const altKm = Math.sqrt(p.x ** 2 + p.y ** 2 + p.z ** 2) - 6378.135
        if (altKm < f.altMin || altKm > f.altMax) return false
      }

      return true
    })
  }, [sats, deferredFilters, catalog, catalogLoaded, soloMode, selectedId])

  const displaySats = useMemo(() => {
    if (soloMode && selectedId !== null) return filteredSats.filter(s => s.id === selectedId)
    return filteredSats
  }, [filteredSats, soloMode, selectedId])

  function handleSelect(id: number, name: string) {
    const isDeselect = selectedId === id
    setSelectedId(isDeselect ? null : id)
    setSelectedName(isDeselect ? null : name)
    if (isDeselect) { setFlyToTarget(null); setScrollToSat(null); setSoloMode(false); setCameraFollow(false) }
    // switching satellite clears the passes point
    if (!isDeselect && id !== selectedId) { setPassesPoint(null); setPassesPointVec(null) }
  }

  function handleSearchSelect(sat: ParsedSat) {
    setSelectedId(sat.id)
    setSelectedName(sat.name)
    setScrollToSat(sat)
    const pos = tleToXYZ(sat.satrec, simTime)
    if (pos) setFlyToTarget(pos)
  }

  function handleDeselect() {
    setSelectedId(null)
    setSelectedName(null)
    setFlyToTarget(null)
    setScrollToSat(null)
    setPassesPoint(null)
    setPassesPointVec(null)
  }

  function handleGlobeRightClick(point: THREE.Vector3) {
    const { lat, lon } = threePointToLatLon(point.x, point.y, point.z)
    setPassesPoint({ lat, lon })
    setPassesPointVec(point)
  }

  function handle2DRightClick(lat: number, lon: number) {
    setPassesPoint({ lat, lon })
    setPassesPointVec(null)
  }

  const hasSession = sessionSats.length > 0

  return (
    <div className="relative w-full h-svh overflow-hidden">
      {/* HUD top-left */}
      {!selectedSat && (
        <div className="absolute top-4 left-4 z-10 select-none pointer-events-none flex flex-col gap-2">

          {/* Controls hint */}
          <div className="bg-black/50 border border-white/10 backdrop-blur-sm rounded-xl px-3 py-2.5 flex flex-col gap-1 font-mono text-xs">
            <div className="text-white/35 text-[10px] uppercase tracking-widest mb-0.5">
              {mode === "3d" ? "3D глобус" : "2D карта"}
            </div>
            {mode === "3d" ? (
              <>
                <HudRow icon="🖱" text="Колёсико — приближение" />
                <HudRow icon="↔" text="ЛКМ — вращение" />
                <HudRow icon="🛰" text="Клик по спутнику — информация" />
                <HudRow icon="🖱" text="ПКМ — пролёты всех спутников над точкой" />
                <div className="border-t border-white/8 mt-1 pt-1 flex flex-col gap-1">
                  <div className="text-white/25 text-[10px] uppercase tracking-wider">При выбранном спутнике</div>
                  <HudRow icon="🖱" text="ПКМ — пролёты спутника над точкой" />
                  <HudRow icon="📍" text="Панель → зона радио / покрытия" />
                </div>
              </>
            ) : (
              <>
                <HudRow icon="🖱" text="Колёсико — приближение" />
                <HudRow icon="↔" text="ЛКМ — перемещение" />
                <HudRow icon="🛰" text="Клик по спутнику — информация" />
                <HudRow icon="🖱" text="ПКМ — пролёты всех спутников над точкой" />
                <div className="border-t border-white/8 mt-1 pt-1 flex flex-col gap-1">
                  <div className="text-white/25 text-[10px] uppercase tracking-wider">При выбранном спутнике</div>
                  <HudRow icon="🖱" text="ПКМ — пролёты спутника над точкой" />
                  <HudRow icon="📍" text="Панель → зона радио / покрытия" />
                </div>
              </>
            )}
            <div className="border-t border-white/8 mt-1 pt-1 text-white/40 text-[10px]">
              {loading ? "Загрузка спутников…" : `Спутников: ${filteredSats.length}${!sessionOnly ? ` / ${total}` : ""}`}
            </div>
            {loadingSession && (
              <div className="text-orange-400/60 text-[10px] animate-pulse">Восстановление сессии…</div>
            )}
          </div>

        </div>
      )}

      {selectedSat && (
        <SatInfoPanel
          sat={selectedSat}
          simTime={simTime}
          onClose={handleDeselect}
          onFlyTo={() => handleSearchSelect(selectedSat)}
          sessionOnly={sessionOnly && !!sessionId}
          sessionId={sessionId}
          showVisibility={showVisibility}
          onToggleVisibility={() => setShowVisibility(v => !v)}
          showCoverage={showCoverage}
          onToggleCoverage={() => setShowCoverage(v => !v)}
          soloMode={soloMode}
          onToggleSoloMode={() => setSoloMode(v => !v)}
          cameraFollow={cameraFollow}
          onToggleCameraFollow={() => setCameraFollow(v => !v)}
        />
      )}

      {!loading && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
          <SatSearch sats={sats} onSelect={handleSearchSelect} />
        </div>
      )}

      {/* Toggle button + Filter panel (top-right) */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2 pointer-events-none">
        <Button
          variant="outline"
          size="sm"
          className="pointer-events-auto bg-black/40 border-white/20 text-white hover:bg-white/10 hover:text-white backdrop-blur-sm"
          onClick={() => {
            const nextMode = mode === "3d" ? "2d" : "3d"
            setMode(nextMode)
            // Adjust default altMax for the new mode
            const nextAltMax = nextMode === "2d" ? 400 : 4000
            const nextFilters = { ...filters, altMax: nextAltMax }
            setFilters(nextFilters)
            setDeferredFilters(nextFilters)
            if (selectedId !== null) {
              const sel = sats.find(s => s.id === selectedId)
              if (sel) {
                setScrollToSat(sel)
                const pos = tleToXYZ(sel.satrec, simTime)
                if (pos) setFlyToTarget(pos)
              }
            }
          }}
        >
          {mode === "3d" ? "2D карта" : "3D глобус"}
        </Button>
        <FilterPanel
          filters={filters}
          onChange={handleFiltersChange}
          catalog={catalog}
          loadingCatalog={loadingCatalog}
          catalogLoaded={catalogLoaded}
          onOpen={() => loadAll(sessionOnly && !!sessionId, sessionId)}
          totalVisible={filteredSats.length}
          totalAll={sats.length}
        />
      </div>

      {mode === "3d" ? (
        <Canvas
          camera={{ position: [0, 0, 6], fov: 45, near: 0.1, far: 1000 }}
          gl={{ antialias: true, alpha: false }}
          style={{ background: "#000008" }}
          onContextMenu={e => e.preventDefault()}
        >
          <Scene
            sats={displaySats}
            selectedId={selectedId}
            flyToTarget={flyToTarget}
            simTime={simTime}
            onSelect={handleSelect}
            onDeselect={handleDeselect}
            onFlyDone={() => setFlyToTarget(null)}
            onRightClick={handleGlobeRightClick}
            passesPoint={passesPointVec}
            showVisibility={showVisibility}
            showCoverage={showCoverage}
            cameraFollow={cameraFollow}
          />
        </Canvas>
      ) : (
        <Earth2D
          sats={displaySats}
          selectedId={selectedId}
          simTime={simTime}
          onSelect={handleSelect}
          onDeselect={handleDeselect}
          scrollToSat={scrollToSat}
          showVisibility={showVisibility}
          showCoverage={showCoverage}
          passesPoint={passesPoint}
          onRightClick={handle2DRightClick}
        />
      )}

      {/* Passes modal */}
      {passesPoint && (
        <PassesPanel
          noradId={selectedSat?.id ?? null}
          satName={selectedSat?.name ?? null}
          lat={passesPoint.lat}
          lon={passesPoint.lon}
          sessionOnly={sessionOnly && !!sessionId}
          sessionId={sessionId}
          onClose={() => { setPassesPoint(null); setPassesPointVec(null) }}
        />
      )}

      {/* Bottom-right: upload panel + controls */}
      <div className="absolute bottom-4 right-4 z-20 pointer-events-auto flex flex-col items-end gap-2">
        {uploadOpen && (
          <TleUploadPanel
            open={uploadOpen}
            onClose={() => setUploadOpen(false)}
            sessionSatsCount={sessionSats.length}
            sessionOnly={sessionOnly}
            onToggleSessionOnly={() => setSessionOnly(o => !o)}
            onUploadFile={uploadFile}
            onUploadText={uploadText}
            onClearSession={clearSession}
          />
        )}

        {/* Session toggle — visible even when panel closed, only if session exists */}
        {hasSession && !uploadOpen && (
          <button
            onClick={() => setSessionOnly(o => !o)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors backdrop-blur-sm
              ${sessionOnly
                ? "bg-orange-400/15 border-orange-400/30 text-orange-300 hover:bg-orange-400/25"
                : "bg-black/50 border-white/15 text-white/50 hover:border-white/30 hover:text-white/80"}`}
          >
            {sessionOnly ? `Свои (${sessionSats.length})` : "Все спутники"}
          </button>
        )}

        <button
          onClick={() => setUploadOpen(o => !o)}
          title="Загрузить TLE"
          className={`w-80 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors backdrop-blur-sm
            ${uploadOpen || hasSession
              ? "bg-orange-400/15 border-orange-400/30 text-orange-300 hover:bg-orange-400/25"
              : "bg-black/50 border-white/15 text-white/50 hover:border-white/30 hover:text-white/80"}`}
        >
          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M7 1v8M4 4l3-3 3 3" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M1 10v1a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-1" strokeLinecap="round"/>
          </svg>
          {hasSession ? `TLE (${sessionSats.length})` : "TLE"}
        </button>

        <TimeControl
          simTime={simTime}
          playing={playing}
          speed={speed}
          direction={direction}
          onPlayPause={() => setPlaying(p => !p)}
          onSpeedUp={() => setSpeed(SPEEDS[Math.min(SPEEDS.indexOf(speedRef.current) + 1, SPEEDS.length - 1)])}
          onSpeedDown={() => setSpeed(SPEEDS[Math.max(SPEEDS.indexOf(speedRef.current) - 1, 0)])}
          onSetDirection={setDirection}
          onReset={() => { setSimTime(new Date()); setDirection(1); setSpeed(1) }}
          onTimeChange={d => { setSimTime(d); setPlaying(false) }}
        />
      </div>

      {/* Bottom-left: grouping button + panel */}
      <div className="absolute bottom-4 left-4 z-20 pointer-events-auto flex flex-col items-start gap-2">
        {groupingOpen && (
          <GroupingPanel
            open={groupingOpen}
            onClose={() => setGroupingOpen(false)}
            catalog={catalog}
            catalogLoaded={catalogLoaded}
            sats={sats}
          />
        )}
        <button
          onClick={() => setGroupingOpen(o => !o)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors backdrop-blur-sm
            ${groupingOpen
              ? "bg-violet-400/15 border-violet-400/30 text-violet-300 hover:bg-violet-400/25"
              : "bg-black/50 border-white/15 text-white/50 hover:border-white/30 hover:text-white/80"}`}
        >
          <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4">
            <rect x="1" y="1" width="5" height="5" rx="1"/>
            <rect x="8" y="1" width="5" height="5" rx="1"/>
            <rect x="1" y="8" width="5" height="5" rx="1"/>
            <rect x="8" y="8" width="5" height="5" rx="1"/>
          </svg>
          Группировки
        </button>
      </div>
    </div>
  )
}

export default Earth3D
