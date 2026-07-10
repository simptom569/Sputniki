import * as satellite from "satellite.js"
import { EARTH_RADIUS_KM, ORBIT_STEPS } from "./constants"

export function getSatLatLon(satrec: satellite.SatRec, date: Date) {
  const posVel = satellite.propagate(satrec, date)
  if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return null
  const gmst = satellite.gstime(date)
  const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
  return {
    u: (satellite.degreesLong(geo.longitude) + 180) / 360,
    v: (90 - satellite.degreesLat(geo.latitude)) / 180,
    latDeg: satellite.degreesLat(geo.latitude),
    lonDeg: satellite.degreesLong(geo.longitude),
    altKm: geo.height,
  }
}

const MIN_ELEVATION_RAD = (15 * Math.PI) / 180

function visibilityAngleDeg(altKm: number): number {
  const R = EARTH_RADIUS_KM
  const val = (R / (R + altKm)) * Math.cos(MIN_ELEVATION_RAD)
  if (val >= 1) return 0
  return (Math.acos(val) - MIN_ELEVATION_RAD) * (180 / Math.PI)
}

/** Build a circle of UV points around (latDeg, lonDeg) with given angular radius in degrees */
export function buildVisibilityCircle2D(
  latDeg: number, lonDeg: number, altKm: number, steps = 90,
): { u: number; v: number }[] {
  const angularR = visibilityAngleDeg(altKm)
  if (angularR <= 0) return []

  const latRad = (latDeg * Math.PI) / 180
  const lonRad = (lonDeg * Math.PI) / 180
  const rRad = (angularR * Math.PI) / 180
  const pts: { u: number; v: number }[] = []

  for (let i = 0; i <= steps; i++) {
    const az = (i / steps) * 2 * Math.PI
    // Spherical cap point at angular distance rRad in direction az from center
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(rRad) + Math.cos(latRad) * Math.sin(rRad) * Math.cos(az),
    )
    const pLon = lonRad + Math.atan2(
      Math.sin(az) * Math.sin(rRad) * Math.cos(latRad),
      Math.cos(rRad) - Math.sin(latRad) * Math.sin(pLat),
    )
    const latD = pLat * (180 / Math.PI)
    let lonD = pLon * (180 / Math.PI)
    while (lonD > 180) lonD -= 360
    while (lonD < -180) lonD += 360
    pts.push({
      u: (lonD + 180) / 360,
      v: (90 - latD) / 180,
    })
  }
  return pts
}

/** Build coverage strip for one full orbital period as array of UV rings */
export function buildCoverage2D(
  satrec: satellite.SatRec, now: Date, steps = 240,
): { u: number; v: number }[][] {
  const periodMs = (2 * Math.PI / satrec.no) * 60 * 1000
  const rings: { u: number; v: number }[][] = []

  for (let s = 0; s <= steps; s++) {
    const t = new Date(now.getTime() + (s / steps) * periodMs)
    const posVel = satellite.propagate(satrec, t)
    if (!posVel || typeof posVel.position === "boolean" || !posVel.position) continue
    const gmst = satellite.gstime(t)
    const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
    const latDeg = satellite.degreesLat(geo.latitude)
    const lonDeg = satellite.degreesLong(geo.longitude)
    const ring = buildVisibilityCircle2D(latDeg, lonDeg, geo.height, 32)
    if (ring.length > 0) rings.push(ring)
  }
  return rings
}

/** Convert canvas click (mx, my) to lat/lon degrees */
export function screenToLatLon(
  mx: number, my: number,
  imgW: number, imgH: number,
  imgLeft: number, imgTop: number,
): { lat: number; lon: number } {
  const u = (mx - imgLeft) / imgW
  const v = (my - imgTop) / imgH
  return {
    lat: 90 - v * 180,
    lon: u * 360 - 180,
  }
}

export function latLonToScreen(
  u: number, v: number,
  imgW: number, imgH: number,
  imgLeft: number, imgTop: number,
) {
  return { x: imgLeft + u * imgW, y: imgTop + v * imgH }
}

export function buildOrbit2D(satrec: satellite.SatRec, now: Date) {
  const periodMs = (2 * Math.PI / satrec.no) * 60 * 1000
  const gmst = satellite.gstime(now)
  const points: { u: number; v: number }[] = []
  for (let i = 0; i <= ORBIT_STEPS; i++) {
    const t = new Date(now.getTime() + (i / ORBIT_STEPS) * periodMs)
    const posVel = satellite.propagate(satrec, t)
    if (!posVel || typeof posVel.position === "boolean" || !posVel.position) continue
    const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
    points.push({
      u: (satellite.degreesLong(geo.longitude) + 180) / 360,
      v: (90 - satellite.degreesLat(geo.latitude)) / 180,
    })
  }
  return points
}
