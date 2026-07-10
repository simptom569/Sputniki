import * as THREE from "three"
import * as satellite from "satellite.js"
import { EARTH_RADIUS_KM, SCALE, ORBIT_STEPS } from "./constants"

export function tleToXYZ(satrec: satellite.SatRec, date: Date): THREE.Vector3 | null {
  const posVel = satellite.propagate(satrec, date)
  if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return null

  const gmst = satellite.gstime(date)
  const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)

  const lat = geo.latitude
  const lon = geo.longitude
  const alt = geo.height

  const r = (EARTH_RADIUS_KM + alt) * SCALE
  const phi = lon + Math.PI
  const theta = Math.PI / 2 - lat

  return new THREE.Vector3(
    -r * Math.cos(phi) * Math.sin(theta),
     r * Math.cos(theta),
     r * Math.sin(phi) * Math.sin(theta),
  )
}

export function eciToThreeXYZ(eciPos: satellite.EciVec3<number>, gmst: number, altKm: number): THREE.Vector3 {
  const geo = satellite.eciToGeodetic(eciPos, gmst)
  const r = (EARTH_RADIUS_KM + altKm) * SCALE
  const phi = geo.longitude + Math.PI
  const theta = Math.PI / 2 - geo.latitude
  return new THREE.Vector3(
    -r * Math.cos(phi) * Math.sin(theta),
     r * Math.cos(theta),
     r * Math.sin(phi) * Math.sin(theta),
  )
}

export function buildOrbitPoints(satrec: satellite.SatRec, now: Date): THREE.Vector3[] {
  const periodMs = (2 * Math.PI / satrec.no) * 60 * 1000
  const gmst = satellite.gstime(now)
  const points: THREE.Vector3[] = []

  for (let i = 0; i <= ORBIT_STEPS; i++) {
    const t = new Date(now.getTime() + (i / ORBIT_STEPS) * periodMs)
    const posVel = satellite.propagate(satrec, t)
    if (!posVel || typeof posVel.position === "boolean" || !posVel.position) continue

    const eciPos = posVel.position as satellite.EciVec3<number>
    const alt = Math.sqrt(eciPos.x ** 2 + eciPos.y ** 2 + eciPos.z ** 2) - EARTH_RADIUS_KM
    points.push(eciToThreeXYZ(eciPos, gmst, alt))
  }

  return points
}
