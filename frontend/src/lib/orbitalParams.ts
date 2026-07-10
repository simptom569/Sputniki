import * as satellite from "satellite.js"
import { EARTH_RADIUS_EQUATORIAL_KM } from "./constants"

export function calcOrbitalParams(satrec: satellite.SatRec) {
  const GM = 398600.4418
  const n = satrec.no / 60
  const a = Math.cbrt(GM / (n * n))
  const e = satrec.ecco
  const apogee = Math.round(a * (1 + e) - EARTH_RADIUS_EQUATORIAL_KM)
  const perigee = Math.round(a * (1 - e) - EARTH_RADIUS_EQUATORIAL_KM)
  const periodMin = (2 * Math.PI / satrec.no).toFixed(1)
  return { apogee, perigee, periodMin }
}

export function getCurrentCoords(satrec: satellite.SatRec, now: Date = new Date()) {
  const posVel = satellite.propagate(satrec, now)
  if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return null
  const gmst = satellite.gstime(now)
  const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
  return {
    lat: satellite.degreesLat(geo.latitude).toFixed(2),
    lon: satellite.degreesLong(geo.longitude).toFixed(2),
    alt: Math.round(geo.height),
  }
}
