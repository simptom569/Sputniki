import { useRef, useMemo } from "react"
import * as THREE from "three"
import { useFrame } from "@react-three/fiber"
import * as satellite from "satellite.js"
import { EARTH_RADIUS_KM, EARTH_RADIUS_3D } from "@/lib/constants"

const MIN_ELEVATION_RAD = (15 * Math.PI) / 180
const SEGMENTS = 96

/** Earth-central angle of the visibility footprint */
function visibilityAngle(altKm: number): number {
  const R = EARTH_RADIUS_KM
  return Math.acos((R / (R + altKm)) * Math.cos(MIN_ELEVATION_RAD)) - MIN_ELEVATION_RAD
}

/** Subpoint in Three.js world coords (on Earth surface) from geodetic */
function subpointVec(lat: number, lon: number): THREE.Vector3 {
  const phi = lon + Math.PI
  const theta = Math.PI / 2 - lat
  return new THREE.Vector3(
    -EARTH_RADIUS_3D * Math.cos(phi) * Math.sin(theta),
     EARTH_RADIUS_3D * Math.cos(theta),
     EARTH_RADIUS_3D * Math.sin(phi) * Math.sin(theta),
  )
}

export function VisibilityZone({ satrec, simTime }: { satrec: satellite.SatRec; simTime: Date }) {
  const simTimeRef = useRef(simTime)
  simTimeRef.current = simTime

  // Outline geometry
  const outlineGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3))
    return geo
  }, [])

  // Fill geometry: center (0) + ring (1..SEGMENTS+1)
  const fillGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEGMENTS + 2) * 3), 3))
    const idx: number[] = []
    for (let i = 1; i <= SEGMENTS; i++) idx.push(0, i, i === SEGMENTS ? 1 : i + 1)
    geo.setIndex(idx)
    return geo
  }, [])

  const outlineMat = useMemo(() => new THREE.LineBasicMaterial({
    color: "#00ff99",
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  }), [])

  const fillMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: "#00ff99",
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  }), [])

  const outlineRef = useRef<THREE.LineLoop>(null)
  const fillRef = useRef<THREE.Mesh>(null)

  const quat = useMemo(() => new THREE.Quaternion(), [])
  const up = useMemo(() => new THREE.Vector3(0, 0, 1), [])

  useFrame(() => {
    const now = simTimeRef.current
    const posVel = satellite.propagate(satrec, now)
    if (!posVel || typeof posVel.position === "boolean" || !posVel.position) return

    const gmst = satellite.gstime(now)
    const geo = satellite.eciToGeodetic(posVel.position as satellite.EciVec3<number>, gmst)
    const angularR = visibilityAngle(geo.height)
    if (isNaN(angularR) || angularR <= 0) return

    const sub = subpointVec(geo.latitude, geo.longitude)
    quat.setFromUnitVectors(up, sub.clone().normalize())

    const sinR = Math.sin(angularR)
    const cosR = Math.cos(angularR)
    const R3D = EARTH_RADIUS_3D + 0.005

    const outlinePos = outlineGeo.getAttribute("position") as THREE.BufferAttribute
    const fillPos = fillGeo.getAttribute("position") as THREE.BufferAttribute

    // center for fill fan
    fillPos.setXYZ(0, sub.x, sub.y, sub.z)

    for (let i = 0; i <= SEGMENTS; i++) {
      const a = (i / SEGMENTS) * Math.PI * 2
      const p = new THREE.Vector3(sinR * Math.cos(a), sinR * Math.sin(a), cosR)
        .applyQuaternion(quat)
        .multiplyScalar(R3D)

      outlinePos.setXYZ(i, p.x, p.y, p.z)
      if (i < SEGMENTS) fillPos.setXYZ(i + 1, p.x, p.y, p.z)
    }
    // close the ring for fill
    fillPos.setXYZ(SEGMENTS + 1, fillPos.getX(1), fillPos.getY(1), fillPos.getZ(1))

    outlinePos.needsUpdate = true
    fillPos.needsUpdate = true
    outlineGeo.computeBoundingSphere()
    fillGeo.computeBoundingSphere()
  })

  return (
    <>
      <lineLoop ref={outlineRef} geometry={outlineGeo} material={outlineMat} />
      <mesh ref={fillRef} geometry={fillGeo} material={fillMat} />
    </>
  )
}
