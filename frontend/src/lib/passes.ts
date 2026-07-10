import * as satellite from "satellite.js"

export interface Pass {
  rise: Date        // начало пролёта (elevation > 0)
  set: Date         // конец пролёта
  maxEl: number     // максимальная высота (°)
  maxElTime: Date
  riseAz: number    // азимут при подъёме (°)
  setAz: number     // азимут при заходе (°)
}

/** Elevation and azimuth from observer to satellite (degrees) */
function getElAz(
  satrec: satellite.SatRec,
  date: Date,
  latRad: number,
  lonRad: number,
): { el: number; az: number } | null {
  const posVel = satellite.propagate(satrec, date)
  if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return null

  const gmst = satellite.gstime(date)
  const observer: satellite.GeodeticLocation = {
    latitude: latRad,
    longitude: lonRad,
    height: 0,
  }
  const lookAngles = satellite.ecfToLookAngles(
    observer,
    satellite.eciToEcf(posVel.position as satellite.EciVec3<number>, gmst),
  )
  return {
    el: (lookAngles.elevation * 180) / Math.PI,
    az: ((lookAngles.azimuth * 180) / Math.PI + 360) % 360,
  }
}

/**
 * Find next N passes of a satellite over a ground point.
 * @param satrec   satellite record
 * @param latDeg   observer latitude (degrees)
 * @param lonDeg   observer longitude (degrees)
 * @param count    how many passes to find (default 3)
 * @param searchMs how far ahead to search in ms (default 7 days)
 */
export function findNextPasses(
  satrec: satellite.SatRec,
  latDeg: number,
  lonDeg: number,
  count = 3,
  searchMs = 7 * 24 * 60 * 60 * 1000,
): Pass[] {
  const latRad = (latDeg * Math.PI) / 180
  const lonRad = (lonDeg * Math.PI) / 180
  const stepMs = 15_000 // coarse step: 15 s
  const fineMs = 1_000  // fine step: 1 s

  const passes: Pass[] = []
  const now = Date.now()
  const end = now + searchMs

  let t = now
  let prevEl = getElAz(satrec, new Date(t), latRad, lonRad)?.el ?? -90

  while (t < end && passes.length < count) {
    t += stepMs
    const obs = getElAz(satrec, new Date(t), latRad, lonRad)
    if (!obs) { prevEl = -90; continue }
    const { el } = obs

    // Rising edge: satellite crosses horizon upward
    if (prevEl <= 0 && el > 0) {
      // Refine rise time
      let lo = t - stepMs, hi = t
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2
        const e = getElAz(satrec, new Date(mid), latRad, lonRad)?.el ?? -90
        if (e <= 0) lo = mid; else hi = mid
      }
      const riseTime = new Date(hi)
      const riseObs = getElAz(satrec, riseTime, latRad, lonRad)!

      // Walk forward to find set time and max elevation
      let maxEl = el, maxElTime = t
      let cur = t
      while (cur < end) {
        cur += fineMs
        const o = getElAz(satrec, new Date(cur), latRad, lonRad)
        if (!o) break
        if (o.el > maxEl) { maxEl = o.el; maxElTime = cur }
        if (o.el <= 0) break
      }

      // Refine set time
      let slo = cur - fineMs, shi = cur
      for (let i = 0; i < 8; i++) {
        const mid = (slo + shi) / 2
        const e = getElAz(satrec, new Date(mid), latRad, lonRad)?.el ?? -90
        if (e > 0) slo = mid; else shi = mid
      }
      const setTime = new Date(shi)
      const setObs = getElAz(satrec, setTime, latRad, lonRad)!

      passes.push({
        rise: riseTime,
        set: setTime,
        maxEl,
        maxElTime: new Date(maxElTime),
        riseAz: riseObs.az,
        setAz: setObs.az,
      })

      t = cur // continue after the pass
      prevEl = 0
      continue
    }

    prevEl = el
  }

  return passes
}

/** Convert Three.js sphere point → {lat, lon} in degrees.
 *
 * SphereGeometry formula (coords.ts):
 *   x = -r * cos(phi) * sin(theta)
 *   y =  r * cos(theta)
 *   z =  r * sin(phi) * sin(theta)
 * where phi = lon + PI  (phi ∈ 0..2π when lon ∈ -π..π)
 *       theta = PI/2 - lat  (theta ∈ 0..π)
 */
export function threePointToLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const r = Math.sqrt(x * x + y * y + z * z)
  const nx = x / r, ny = y / r, nz = z / r

  // theta from y = cos(theta)
  const theta = Math.acos(Math.max(-1, Math.min(1, ny)))
  const lat = (Math.PI / 2 - theta) * (180 / Math.PI)

  // phi from x = -cos(phi)*sin(theta), z = sin(phi)*sin(theta)
  // → atan2(z, -x) gives phi, but atan2 returns -PI..PI
  // phi = lon + PI where lon ∈ -PI..PI means phi ∈ 0..2PI
  // atan2(z, -x): when lon=0 → phi=PI → x=-sin(theta), z=0 → atan2(0,-(-sin))=atan2(0,+)=0  WRONG
  // Better: lon = atan2(z, -x) directly gives lon+PI mapped to -PI..PI
  // so lon = atan2(z, -x) - PI, then wrap to -PI..PI
  let phi = Math.atan2(nz, -nx)   // this equals lon + PI, but atan2 wraps at 0 differently
  // atan2(sin(phi), cos(phi)) = phi only when cos component is -nx = cos(phi)*sin(theta)
  // Actually atan2(nz, -nx) = atan2(sin(phi)*sin(theta), cos(phi)*sin(theta)) = atan2(sin(phi), cos(phi)) = phi
  // So phi ∈ (-PI, PI], meaning lon = phi - PI ∈ (-2PI, 0]
  // Normalize to -180..180:
  let lon = (phi - Math.PI) * (180 / Math.PI)
  if (lon < -180) lon += 360

  return { lat, lon }
}
