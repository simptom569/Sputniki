import { useRef, useState, useEffect, useCallback } from "react"
import { getSatLatLon } from "@/lib/coords2d"
import { Sat2DCanvas } from "./Sat2DCanvas"
import type { ParsedSat } from "@/types/satellite"

export function Earth2D({
  sats,
  selectedId,
  simTime,
  onSelect,
  onDeselect,
  scrollToSat,
  showVisibility,
  showCoverage,
  passesPoint,
  onRightClick,
}: {
  sats: ParsedSat[]
  selectedId: number | null
  simTime: Date
  onSelect: (id: number, name: string) => void
  onDeselect: () => void
  scrollToSat: ParsedSat | null
  showVisibility?: boolean
  showCoverage?: boolean
  passesPoint?: { lat: number; lon: number } | null
  onRightClick?: (lat: number, lon: number) => void
}) {
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 })
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 })

  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 })
  const didDrag = useRef(false)
  const draggingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const clickRef = useRef<((mx: number, my: number) => boolean) | null>(null)

  // Keep refs in sync so global handlers never have stale closures
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const containerSizeRef = useRef(containerSize)
  containerSizeRef.current = containerSize
  const imgSizeRef = useRef(imgSize)
  imgSizeRef.current = imgSize
  const onDeselectRef = useRef(onDeselect)
  onDeselectRef.current = onDeselect

  const clampOffset = useCallback(
    (x: number, y: number, z: number) => {
      const cw = containerSize.w
      const ch = containerSize.h
      const scaledW = cw * z
      const scaledH = imgSize.w > 0 ? (imgSize.h / imgSize.w) * cw * z : ch * z
      const maxX = Math.max(0, (scaledW - cw) / 2)
      const maxY = Math.max(0, (scaledH - ch) / 2)
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      }
    },
    [containerSize, imgSize],
  )

  // clampOffset via refs — for use inside document handlers
  function clampOffsetRef(x: number, y: number, z: number) {
    const { w: cw, h: ch } = containerSizeRef.current
    const { w: iw, h: ih } = imgSizeRef.current
    const scaledW = cw * z
    const scaledH = iw > 0 ? (ih / iw) * cw * z : ch * z
    const maxX = Math.max(0, (scaledW - cw) / 2)
    const maxY = Math.max(0, (scaledH - ch) / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    }
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setContainerSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setContainerSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  // Global handlers — registered once, read everything via refs
  useEffect(() => {
    function onGlobalMove(e: MouseEvent) {
      if (!draggingRef.current) return
      const dx = e.clientX - dragStart.current.x
      const dy = e.clientY - dragStart.current.y
      if (Math.hypot(dx, dy) > 5) didDrag.current = true
      const z = zoomRef.current
      setOffset(clampOffsetRef(dragStart.current.ox + dx, dragStart.current.oy + dy, z))
    }

    function onGlobalUp(e: MouseEvent) {
      if (!draggingRef.current) return
      draggingRef.current = false
      setDragging(false)
      if (e.button !== 0) { didDrag.current = false; return } // ignore non-LMB
      if (!didDrag.current && clickRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const hit = clickRef.current(e.clientX - rect.left, e.clientY - rect.top)
        if (!hit) onDeselectRef.current()
      }
      didDrag.current = false
    }

    document.addEventListener("mousemove", onGlobalMove)
    document.addEventListener("mouseup", onGlobalUp)
    return () => {
      document.removeEventListener("mousemove", onGlobalMove)
      document.removeEventListener("mouseup", onGlobalUp)
    }
  }, []) // empty deps — never re-registers, reads live values via refs

  useEffect(() => {
    if (!scrollToSat || containerSize.w === 0 || imgSize.w === 0) return
    const uv = getSatLatLon(scrollToSat.satrec, new Date())
    if (!uv) return
    const imgW = containerSize.w * zoom
    const imgH = (imgSize.h / imgSize.w) * containerSize.w * zoom
    const satX = (uv.u - 0.5) * imgW
    const satY = (uv.v - 0.5) * imgH
    setOffset(clampOffset(-satX, -satY, zoom))
  }, [scrollToSat])

  function onWheel(e: React.WheelEvent) {
    e.preventDefault()
    setZoom(z => {
      const next = Math.min(8, Math.max(1, z - e.deltaY * 0.001))
      setOffset(o => clampOffset(o.x, o.y, next))
      return next
    })
  }

  function onMouseDown(e: React.MouseEvent) {
    if (e.button !== 0) return // only LMB
    draggingRef.current = true
    setDragging(true)
    didDrag.current = false
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-svh bg-[#0a0f1e] overflow-hidden flex items-center justify-center select-none"
      style={{ cursor: dragging ? "grabbing" : "grab" }}
      onWheel={onWheel}
      onMouseDown={onMouseDown}
    >
      <div
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
          transformOrigin: "center center",
          transition: dragging ? "none" : "transform 0.1s ease-out",
          width: "100%",
          position: "relative",
          pointerEvents: "none",
        }}
      >
        <img
          ref={imgRef}
          src="https://unpkg.com/three-globe@2.27.2/example/img/earth-blue-marble.jpg"
          alt="Земля 2D"
          className="w-full h-auto block"
          draggable={false}
          onLoad={e => {
            const img = e.currentTarget
            setImgSize({ w: img.naturalWidth, h: img.naturalHeight })
          }}
        />
        <img
          src="https://unpkg.com/three-globe@2.27.2/example/img/earth-clouds.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
          draggable={false}
        />
      </div>

      {containerSize.w > 0 && imgSize.w > 0 && (
        <Sat2DCanvas
          sats={sats}
          selectedId={selectedId}
          simTime={simTime}
          zoom={zoom}
          offset={offset}
          containerW={containerSize.w}
          containerH={containerSize.h}
          imgNaturalW={imgSize.w}
          imgNaturalH={imgSize.h}
          onSelect={onSelect}
          onClickRef={clickRef}
          showVisibility={showVisibility}
          showCoverage={showCoverage}
          passesPoint={passesPoint}
          onRightClick={onRightClick}
        />
      )}
    </div>
  )
}
