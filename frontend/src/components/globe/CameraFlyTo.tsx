import { useRef, useEffect } from "react"
import * as THREE from "three"
import { useFrame, useThree } from "@react-three/fiber"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"

export function CameraFlyTo({
  target,
  onDone,
  controlsRef,
}: {
  target: THREE.Vector3 | null
  onDone: () => void
  controlsRef: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera } = useThree()
  const flying = useRef(false)
  const flyTarget = useRef<THREE.Vector3 | null>(null)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    if (!target) return
    flyTarget.current = target.clone().normalize().multiplyScalar(5)
    flying.current = true
  }, [target])

  // Cancel flyTo on any user interaction with OrbitControls
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    function cancel() {
      if (flying.current) {
        flying.current = false
        onDoneRef.current()
      }
    }
    controls.addEventListener("start", cancel)
    return () => controls.removeEventListener("start", cancel)
  })

  useFrame(() => {
    if (!flying.current || !flyTarget.current) return
    camera.position.lerp(flyTarget.current, 0.06)
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
    if (camera.position.distanceTo(flyTarget.current) < 0.01) {
      camera.position.copy(flyTarget.current)
      flying.current = false
      onDoneRef.current()
    }
  })

  return null
}
