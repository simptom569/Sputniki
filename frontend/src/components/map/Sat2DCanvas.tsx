import { useRef, useEffect } from "react"
import {
  getSatLatLon, latLonToScreen, buildOrbit2D,
  buildVisibilityCircle2D, buildCoverage2D, screenToLatLon,
} from "@/lib/coords2d"
import type { ParsedSat } from "@/types/satellite"

export function Sat2DCanvas({
  sats,
  selectedId,
  simTime,
  zoom,
  offset,
  containerW,
  containerH,
  imgNaturalW,
  imgNaturalH,
  onSelect,
  onClickRef,
  showVisibility,
  showCoverage,
  passesPoint,
  onRightClick,
}: {
  sats: ParsedSat[]
  selectedId: number | null
  simTime: Date
  zoom: number
  offset: { x: number; y: number }
  containerW: number
  containerH: number
  imgNaturalW: number
  imgNaturalH: number
  onSelect: (id: number, name: string) => void
  onClickRef: React.MutableRefObject<((mx: number, my: number) => boolean) | null>
  showVisibility?: boolean
  showCoverage?: boolean
  passesPoint?: { lat: number; lon: number } | null
  onRightClick?: (lat: number, lon: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>(0)
  const orbitPoints = useRef<{ u: number; v: number }[]>([])
  const coverageRings = useRef<{ u: number; v: number }[][]>([])
  const simTimeRef = useRef(simTime)
  simTimeRef.current = simTime

  // Rebuild orbit & coverage when selection changes
  useEffect(() => {
    if (selectedId === null) {
      orbitPoints.current = []
      coverageRings.current = []
      return
    }
    const sat = sats.find(s => s.id === selectedId)
    if (!sat) return
    orbitPoints.current = buildOrbit2D(sat.satrec, simTime)
    coverageRings.current = buildCoverage2D(sat.satrec, simTime)
  }, [selectedId, sats])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    function draw() {
      const ctx = canvas!.getContext("2d")!
      ctx.clearRect(0, 0, containerW, containerH)

      const imgW = containerW * zoom
      const imgH = imgNaturalH > 0 ? (imgNaturalH / imgNaturalW) * containerW * zoom : 0
      const imgLeft = (containerW - imgW) / 2 + offset.x
      const imgTop = (containerH - imgH) / 2 + offset.y

      const now = simTimeRef.current

      // ── Coverage zone (static strip between consecutive footprint rings) ──
      if (showCoverage && selectedId !== null && coverageRings.current.length > 1) {
        const off = document.createElement("canvas")
        off.width = containerW
        off.height = containerH
        const oc = off.getContext("2d")!
        oc.fillStyle = "rgba(255,170,0,1)"
        oc.setLineDash([])

        const rings = coverageRings.current
        const N = rings[0]?.length ?? 0
        if (N > 0) {
          for (let r = 0; r < rings.length - 1; r++) {
            const A = rings[r]
            const B = rings[r + 1]
            if (!A || !B) continue

            // Draw strip quad by quad between ring A and ring B.
            // Each quad: A[i], A[i+1], B[i+1], B[i]
            // Skip quads that cross the antimeridian (u jump > 0.4 on either ring)
            for (let i = 0; i < N; i++) {
              const i1 = (i + 1) % N
              const a0 = A[i], a1 = A[i1], b0 = B[i], b1 = B[i1]
              // skip if any edge crosses antimeridian
              if (
                Math.abs(a0.u - a1.u) > 0.4 ||
                Math.abs(b0.u - b1.u) > 0.4 ||
                Math.abs(a0.u - b0.u) > 0.4
              ) continue

              oc.beginPath()
              oc.moveTo(imgLeft + a0.u * imgW, imgTop + a0.v * imgH)
              oc.lineTo(imgLeft + a1.u * imgW, imgTop + a1.v * imgH)
              oc.lineTo(imgLeft + b1.u * imgW, imgTop + b1.v * imgH)
              oc.lineTo(imgLeft + b0.u * imgW, imgTop + b0.v * imgH)
              oc.closePath()
              oc.fill()
            }
          }
        }

        ctx.save()
        ctx.globalAlpha = 0.18
        ctx.drawImage(off, 0, 0)
        ctx.restore()
      }

      // ── Orbit line ────────────────────────────────────────────────────
      if (selectedId !== null && orbitPoints.current.length > 1) {
        const pts = orbitPoints.current
        ctx.save()
        ctx.strokeStyle = "rgba(255,180,60,0.55)"
        ctx.lineWidth = 1.5
        ctx.setLineDash([4, 3])
        ctx.beginPath()
        let started = false
        let prevU = -1
        for (const p of pts) {
          const sx = imgLeft + p.u * imgW
          const sy = imgTop + p.v * imgH
          if (started && Math.abs(p.u - prevU) > 0.5) {
            ctx.stroke(); ctx.beginPath(); started = false
          }
          if (!started) { ctx.moveTo(sx, sy); started = true }
          else ctx.lineTo(sx, sy)
          prevU = p.u
        }
        ctx.stroke()
        ctx.restore()
      }

      // ── Visibility zone (dynamic, follows satellite) ───────────────────
      if (showVisibility && selectedId !== null) {
        const sel = sats.find(s => s.id === selectedId)
        if (sel) {
          const uv = getSatLatLon(sel.satrec, now)
          if (uv) {
            const circle = buildVisibilityCircle2D(uv.latDeg, uv.lonDeg, uv.altKm, 90)
            if (circle.length > 2) {
              // Check for antimeridian split
              let hasWrap = false
              for (let i = 1; i < circle.length; i++) {
                if (Math.abs(circle[i].u - circle[i - 1].u) > 0.4) { hasWrap = true; break }
              }

              ctx.save()

              // Fill
              ctx.fillStyle = "rgba(0,255,153,0.13)"
              if (!hasWrap) {
                ctx.beginPath()
                circle.forEach((p, i) => {
                  const sx = imgLeft + p.u * imgW
                  const sy = imgTop + p.v * imgH
                  i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)
                })
                ctx.closePath()
                ctx.fill()
              }

              // Outline — handle antimeridian break
              ctx.strokeStyle = "rgba(0,255,153,0.55)"
              ctx.lineWidth = 1.5
              ctx.setLineDash([])
              ctx.beginPath()
              let seg = false
              let prevU2 = -1
              for (const p of circle) {
                const sx = imgLeft + p.u * imgW
                const sy = imgTop + p.v * imgH
                if (seg && Math.abs(p.u - prevU2) > 0.4) {
                  ctx.stroke(); ctx.beginPath(); seg = false
                }
                if (!seg) { ctx.moveTo(sx, sy); seg = true }
                else ctx.lineTo(sx, sy)
                prevU2 = p.u
              }
              ctx.stroke()
              ctx.restore()
            }
          }
        }
      }

      // ── Satellites ────────────────────────────────────────────────────
      const dotR = Math.min(2.5 * Math.sqrt(zoom), 6)
      const glowBase = Math.min(8 * Math.sqrt(zoom), 20)

      for (const sat of sats) {
        const uv = getSatLatLon(sat.satrec, now)
        if (!uv) continue
        const { x, y } = latLonToScreen(uv.u, uv.v, imgW, imgH, imgLeft, imgTop)
        if (x < -10 || x > containerW + 10 || y < -10 || y > containerH + 10) continue

        const isSelected = sat.id === selectedId
        const coreR = isSelected ? dotR * 2 : dotR
        const glowR = isSelected ? glowBase * 2 : glowBase

        // Glow
        const grd = ctx.createRadialGradient(x, y, 0, x, y, glowR)
        grd.addColorStop(0, isSelected ? "rgba(255,200,80,0.95)" : "rgba(255,255,255,0.7)")
        grd.addColorStop(1, "rgba(255,255,255,0)")
        ctx.beginPath()
        ctx.arc(x, y, glowR, 0, Math.PI * 2)
        ctx.fillStyle = grd
        ctx.fill()

        // Core dot
        ctx.beginPath()
        ctx.arc(x, y, coreR, 0, Math.PI * 2)
        ctx.fillStyle = isSelected ? "#ffb030" : "#ff8800"
        ctx.fill()

        // Ring around selected
        if (isSelected) {
          ctx.beginPath()
          ctx.arc(x, y, coreR + 3, 0, Math.PI * 2)
          ctx.strokeStyle = "rgba(255,200,80,0.6)"
          ctx.lineWidth = 1.5
          ctx.setLineDash([])
          ctx.stroke()
        }
      }

      // ── Passes point marker ───────────────────────────────────────────
      if (passesPoint) {
        const u = (passesPoint.lon + 180) / 360
        const v = (90 - passesPoint.lat) / 180
        const { x, y } = latLonToScreen(u, v, imgW, imgH, imgLeft, imgTop)

        ctx.save()
        // Outer glow
        const grd = ctx.createRadialGradient(x, y, 0, x, y, 14)
        grd.addColorStop(0, "rgba(255,255,255,0.4)")
        grd.addColorStop(1, "rgba(255,255,255,0)")
        ctx.beginPath()
        ctx.arc(x, y, 14, 0, Math.PI * 2)
        ctx.fillStyle = grd
        ctx.fill()
        // White dot
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, Math.PI * 2)
        ctx.fillStyle = "#ffffff"
        ctx.fill()
        // Crosshair lines
        ctx.strokeStyle = "rgba(255,255,255,0.6)"
        ctx.lineWidth = 1
        ctx.setLineDash([2, 2])
        ctx.beginPath()
        ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y)
        ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10)
        ctx.stroke()
        ctx.restore()
      }

      rafRef.current = requestAnimationFrame(draw)
    }

    rafRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafRef.current)
  }, [sats, selectedId, simTime, zoom, offset, containerW, containerH,
      imgNaturalW, imgNaturalH, showVisibility, showCoverage, passesPoint])

  // Click hit-test
  useEffect(() => {
    onClickRef.current = (mx: number, my: number): boolean => {
      const imgW = containerW * zoom
      const imgH = imgNaturalH > 0 ? (imgNaturalH / imgNaturalW) * containerW * zoom : 0
      const imgLeft = (containerW - imgW) / 2 + offset.x
      const imgTop = (containerH - imgH) / 2 + offset.y
      const now = simTimeRef.current
      let closest: ParsedSat | null = null
      let minDist = Math.max(12, 8 * Math.sqrt(zoom))
      for (const sat of sats) {
        const uv = getSatLatLon(sat.satrec, now)
        if (!uv) continue
        const { x, y } = latLonToScreen(uv.u, uv.v, imgW, imgH, imgLeft, imgTop)
        const d = Math.hypot(mx - x, my - y)
        if (d < minDist) { minDist = d; closest = sat }
      }
      if (closest) { onSelect(closest.id, closest.name); return true }
      return false
    }
  })

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault()
    if (!onRightClick || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const imgW = containerW * zoom
    const imgH = imgNaturalH > 0 ? (imgNaturalH / imgNaturalW) * containerW * zoom : 0
    const imgLeft = (containerW - imgW) / 2 + offset.x
    const imgTop = (containerH - imgH) / 2 + offset.y
    const { lat, lon } = screenToLatLon(mx, my, imgW, imgH, imgLeft, imgTop)
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      onRightClick(lat, lon)
    }
  }

  const containerRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ pointerEvents: "auto" }}
      onContextMenu={handleContextMenu}
    >
      <canvas
        ref={canvasRef}
        width={containerW}
        height={containerH}
        className="absolute inset-0"
        style={{ pointerEvents: "none" }}
      />
    </div>
  )
}
