import { useMemo } from "react"
import * as THREE from "three"
import * as satellite from "satellite.js"
import { EARTH_RADIUS_KM, EARTH_RADIUS_3D } from "@/lib/constants"

const MIN_ELEVATION_RAD = (15 * Math.PI) / 180
const COVERAGE_STEPS = 240   // samples per orbit
const RING_SEGS = 48          // vertices per footprint ring

function visibilityAngle(altKm: number): number {
  const R = EARTH_RADIUS_KM
  const val = (R / (R + altKm)) * Math.cos(MIN_ELEVATION_RAD)
  if (val >= 1) return 0
  return Math.acos(val) - MIN_ELEVATION_RAD
}

function buildCoverageGeometry(satrec: satellite.SatRec, now: Date): THREE.BufferGeometry {
  const periodMs = (2 * Math.PI / satrec.no) * 60 * 1000
  const stepMs = periodMs / COVERAGE_STEPS
  const R3D = EARTH_RADIUS_3D + 0.004
  const up = new THREE.Vector3(0, 0, 1)
  const quat = new THREE.Quaternion()

  // Collect one ring per step
  type Ring = THREE.Vector3[]
  const rings: (Ring | null)[] = []

  for (let s = 0; s <= COVERAGE_STEPS; s++) {
    const t = new Date(now.getTime() + s * stepMs)
    const posVel = satellite.propagate(satrec, t)
    if (!posVel || typeof posVel.position === "boolean" || !posVel.position) {
      rings.push(null)
      continue
    }

    const gmst = satellite.gstime(t)
    const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
    const angularR = visibilityAngle(geo.height)
    if (isNaN(angularR) || angularR <= 0) { rings.push(null); continue }

    const phi = geo.longitude + Math.PI
    const theta = Math.PI / 2 - geo.latitude
    const sub = new THREE.Vector3(
      -EARTH_RADIUS_3D * Math.cos(phi) * Math.sin(theta),
       EARTH_RADIUS_3D * Math.cos(theta),
       EARTH_RADIUS_3D * Math.sin(phi) * Math.sin(theta),
    )

    quat.setFromUnitVectors(up, sub.clone().normalize())
    const sinR = Math.sin(angularR)
    const cosR = Math.cos(angularR)

    const ring: Ring = []
    for (let i = 0; i < RING_SEGS; i++) {
      const a = (i / RING_SEGS) * Math.PI * 2
      ring.push(
        new THREE.Vector3(sinR * Math.cos(a), sinR * Math.sin(a), cosR)
          .applyQuaternion(quat)
          .multiplyScalar(R3D)
      )
    }
    rings.push(ring)
  }

  // Build triangle strip between consecutive valid rings
  const positions: number[] = []
  const indices: number[] = []

  function addRing(ring: Ring): number {
    const base = positions.length / 3
    for (const v of ring) {
      positions.push(v.x, v.y, v.z)
    }
    return base
  }

  let prevBase: number | null = null

  for (let s = 0; s < rings.length; s++) {
    const ring = rings[s]
    if (!ring) { prevBase = null; continue }

    const base = addRing(ring)

    if (prevBase !== null) {
      // Connect prevBase ring to base ring with a strip
      for (let i = 0; i < RING_SEGS; i++) {
        const next = (i + 1) % RING_SEGS
        const a0 = prevBase + i
        const a1 = prevBase + next
        const b0 = base + i
        const b1 = base + next
        indices.push(a0, b0, a1)
        indices.push(b0, b1, a1)
      }
    }

    prevBase = base
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function CoverageZone({ satrec, simTime }: { satrec: satellite.SatRec; simTime: Date }) {
  const geometry = useMemo(
    () => buildCoverageGeometry(satrec, simTime),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [satrec],
  )

  const material = useMemo(() => new THREE.MeshBasicMaterial({
    color: "#ffaa00",
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  }), [])

  return <mesh geometry={geometry} material={material} />
}
