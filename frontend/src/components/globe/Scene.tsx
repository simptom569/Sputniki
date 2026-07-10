import { useEffect, useRef } from "react"
import * as THREE from "three"
import { useThree } from "@react-three/fiber"
import type { ThreeEvent } from "@react-three/fiber"
import { OrbitControls, Stars } from "@react-three/drei"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import { Earth } from "./Earth"
import { Satellites } from "./Satellites"
import { OrbitLine } from "./OrbitLine"
import { CameraFlyTo } from "./CameraFlyTo"
import { CameraFollow } from "./CameraFollow"
import { VisibilityZone } from "./VisibilityZone"
import { CoverageZone } from "./CoverageZone"
import type { ParsedSat } from "@/types/satellite"
import { EARTH_RADIUS_3D } from "@/lib/constants"

export function Scene({
  sats,
  selectedId,
  flyToTarget,
  simTime,
  onSelect,
  onDeselect,
  onFlyDone,
  onRightClick,
  passesPoint,
  showVisibility = true,
  showCoverage = true,
  cameraFollow = false,
}: {
  sats: ParsedSat[]
  selectedId: number | null
  flyToTarget: THREE.Vector3 | null
  simTime: Date
  onSelect: (id: number, name: string) => void
  onDeselect: () => void
  onFlyDone: () => void
  onRightClick?: (point: THREE.Vector3) => void
  passesPoint?: THREE.Vector3 | null
  showVisibility?: boolean
  showCoverage?: boolean
  cameraFollow?: boolean
}) {
  const { gl } = useThree()
  const selectedSat = sats.find(s => s.id === selectedId) ?? null
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null)
  const orbitRef = useRef<OrbitControlsImpl>(null)

  useEffect(() => {
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  }, [gl])

  useEffect(() => {
    const canvas = gl.domElement
    function onDown(e: PointerEvent) {
      pointerDownPos.current = { x: e.clientX, y: e.clientY }
    }
    canvas.addEventListener("pointerdown", onDown)
    return () => canvas.removeEventListener("pointerdown", onDown)
  }, [gl])

  function handleBackgroundClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    if (!pointerDownPos.current) return
    const nativeEvent = e.nativeEvent as PointerEvent
    const dx = nativeEvent.clientX - pointerDownPos.current.x
    const dy = nativeEvent.clientY - pointerDownPos.current.y
    if (Math.hypot(dx, dy) > 4) return // was a drag, not a click
    onDeselect()
  }

  function handleContextMenu(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    if (onRightClick) onRightClick(e.point.clone())
  }

  return (
    <>
      <Earth />
      <Satellites sats={sats} selectedId={selectedId} simTime={simTime} onSelect={onSelect} />
      {selectedSat && <OrbitLine satrec={selectedSat.satrec} simTime={simTime} />}
      {selectedSat && showCoverage && <CoverageZone satrec={selectedSat.satrec} simTime={simTime} />}
      {selectedSat && showVisibility && <VisibilityZone satrec={selectedSat.satrec} simTime={simTime} />}
      <Stars radius={300} depth={60} count={8000} factor={4} fade />
      <CameraFlyTo target={flyToTarget} onDone={onFlyDone} controlsRef={orbitRef} />
      {cameraFollow && selectedSat && (
        <CameraFollow satrec={selectedSat.satrec} simTime={simTime} controlsRef={orbitRef} />
      )}

      {/* Click on empty space → deselect (only if not dragging) */}
      <mesh visible={false} onClick={handleBackgroundClick}>
        <sphereGeometry args={[50, 8, 8]} />
        <meshBasicMaterial side={THREE.BackSide} />
      </mesh>

      {/* Right-click catcher on Earth surface */}
      <mesh visible={false} onContextMenu={handleContextMenu}>
        <sphereGeometry args={[EARTH_RADIUS_3D, 32, 32]} />
        <meshBasicMaterial side={THREE.FrontSide} />
      </mesh>

      {/* Marker for passes point — placed on Earth surface */}
      {passesPoint && (
        <mesh position={passesPoint.clone().normalize().multiplyScalar(EARTH_RADIUS_3D + 0.02)}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshBasicMaterial color="#ffffff" depthTest={false} />
        </mesh>
      )}

      <OrbitControls
        ref={orbitRef}
        enablePan={false}
        enableZoom={true}
        minDistance={2.5}
        maxDistance={12}
        zoomSpeed={0.8}
        rotateSpeed={0.5}
      />
    </>
  )
}
