import { useRef, useMemo } from "react"
import * as THREE from "three"
import { useFrame } from "@react-three/fiber"
import type { ThreeEvent } from "@react-three/fiber"
import { tleToXYZ } from "@/lib/coords"
import type { ParsedSat } from "@/types/satellite"

function makeGlowTexture() {
  const size = 64
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")!
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, "rgba(255,255,255,1)")
  grad.addColorStop(0.3, "rgba(255,255,255,0.4)")
  grad.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

export function Satellites({
  sats,
  selectedId,
  simTime,
  onSelect,
}: {
  sats: ParsedSat[]
  selectedId: number | null
  simTime: Date
  onSelect: (id: number, name: string) => void
}) {
  const dimRef = useRef<THREE.InstancedMesh>(null)
  const selRef = useRef<THREE.InstancedMesh>(null)
  const glowGeo = useRef<THREE.BufferGeometry>(null)
  const glowMatRef = useRef<THREE.PointsMaterial>(null)
  const dummy = useRef(new THREE.Object3D())
  const indexMap = useRef<ParsedSat[]>([])
  const glowTex = useMemo(() => makeGlowTexture(), [])
  const positions = useRef<Float32Array>(new Float32Array(sats.length * 3))
  const simTimeRef = useRef(simTime)
  simTimeRef.current = simTime

  if (positions.current.length < sats.length * 3) {
    positions.current = new Float32Array(sats.length * 3)
  }

  useFrame(() => {
    if (!dimRef.current || !selRef.current || sats.length === 0) return
    const now = simTimeRef.current
    const hasSelection = selectedId !== null
    let dimCount = 0
    let selCount = 0
    let glowCount = 0
    indexMap.current = []

    for (let i = 0; i < sats.length; i++) {
      const pos = tleToXYZ(sats[i].satrec, now)
      if (!pos) continue

      const isSel = sats[i].id === selectedId

      dummy.current.position.copy(pos)
      dummy.current.scale.setScalar(isSel ? 2.5 : 1)
      dummy.current.updateMatrix()

      if (isSel) {
        selRef.current.setMatrixAt(selCount, dummy.current.matrix)
        selCount++
      } else {
        dimRef.current.setMatrixAt(dimCount, dummy.current.matrix)
        // store in indexMap at offset dimCount (selected will be after)
        indexMap.current[dimCount] = sats[i]
        dimCount++
      }

      positions.current[glowCount * 3 + 0] = pos.x
      positions.current[glowCount * 3 + 1] = pos.y
      positions.current[glowCount * 3 + 2] = pos.z
      glowCount++
    }

    // store selected sat at the end of indexMap with offset
    if (hasSelection) {
      const sel = sats.find(s => s.id === selectedId)
      if (sel) indexMap.current[dimCount] = sel
    }

    dimRef.current.count = dimCount
    dimRef.current.instanceMatrix.needsUpdate = true
    selRef.current.count = selCount
    selRef.current.instanceMatrix.needsUpdate = true

    // dim dots and glow when something is selected
    const mat = dimRef.current.material as THREE.MeshBasicMaterial
    mat.opacity = hasSelection ? 0.25 : 1

    if (glowMatRef.current) {
      glowMatRef.current.opacity = hasSelection ? 0.15 : 1
    }

    if (glowGeo.current) {
      const attr = glowGeo.current.getAttribute("position") as THREE.BufferAttribute
      attr.array.set(positions.current.subarray(0, glowCount * 3))
      attr.needsUpdate = true
      glowGeo.current.setDrawRange(0, glowCount)
    }
  })

  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation()
    const sat = indexMap.current[e.instanceId ?? -1]
    if (sat) onSelect(sat.id, sat.name)
  }

  if (sats.length === 0) return null

  return (
    <>
      {/* Glow */}
      <points>
        <bufferGeometry key={sats.length} ref={glowGeo}>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(sats.length * 3), 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          ref={glowMatRef}
          map={glowTex}
          size={0.09}
          sizeAttenuation
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          color="#ffffff"
        />
      </points>

      {/* Dimmed dots (non-selected) */}
      <instancedMesh
        key={`dim-${sats.length}`}
        ref={dimRef}
        args={[undefined, undefined, sats.length]}
        onClick={handleClick}
      >
        <sphereGeometry args={[0.008, 16, 16]} />
        <meshBasicMaterial color="#ff8800" transparent />
      </instancedMesh>

      {/* Selected dot */}
      <instancedMesh
        key={`sel-${sats.length}`}
        ref={selRef}
        args={[undefined, undefined, 1]}
      >
        <sphereGeometry args={[0.008, 16, 16]} />
        <meshBasicMaterial color="#ff8800" />
      </instancedMesh>
    </>
  )
}
