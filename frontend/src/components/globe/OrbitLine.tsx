import { useMemo } from "react"
import * as satellite from "satellite.js"
import { Line } from "@react-three/drei"
import { buildOrbitPoints } from "@/lib/coords"

export function OrbitLine({ satrec, simTime }: { satrec: satellite.SatRec; simTime: Date }) {
  const points = useMemo(() => buildOrbitPoints(satrec, simTime), [satrec, simTime])
  if (points.length < 2) return null

  return (
    <Line
      points={points}
      color="#00eaff"
      lineWidth={1}
      transparent
      opacity={0.5}
    />
  )
}
