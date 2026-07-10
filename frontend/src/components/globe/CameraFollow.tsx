import { useRef } from "react"
import * as THREE from "three"
import { useFrame, useThree } from "@react-three/fiber"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import type * as satellite from "satellite.js"
import { tleToXYZ } from "@/lib/coords"

export function CameraFollow({
  satrec,
  simTime,
  controlsRef,
}: {
  satrec: satellite.SatRec
  simTime: Date
  controlsRef: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera } = useThree()
  const simTimeRef = useRef(simTime)
  simTimeRef.current = simTime

  useFrame(() => {
    const pos = tleToXYZ(satrec, simTimeRef.current)
    if (!pos) return

    // Keep current distance from origin, just redirect camera toward satellite
    const dist = camera.position.length()
    const dir = pos.clone().normalize()
    camera.position.copy(dir.multiplyScalar(dist))

    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
  })

  return null
}
