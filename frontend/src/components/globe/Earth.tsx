import { useRef, useState, useEffect } from "react"
import * as THREE from "three"
import { EARTH_RADIUS_3D } from "@/lib/constants"

export function Earth() {
  const meshRef = useRef<THREE.Mesh>(null)
  const cloudsRef = useRef<THREE.Mesh>(null)
  const [textures, setTextures] = useState<{
    earth: THREE.Texture | null
    clouds: THREE.Texture | null
  }>({ earth: null, clouds: null })

  useEffect(() => {
    const loader = new THREE.TextureLoader()
    setTextures({
      earth: loader.load("https://unpkg.com/three-globe@2.27.2/example/img/earth-blue-marble.jpg"),
      clouds: loader.load("https://unpkg.com/three-globe@2.27.2/example/img/earth-clouds.png"),
    })
  }, [])

  if (!textures.earth) return null

  return (
    <group>
      <mesh ref={meshRef}>
        <sphereGeometry args={[EARTH_RADIUS_3D, 64, 64]} />
        <meshBasicMaterial map={textures.earth} />
      </mesh>

      {textures.clouds && (
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[EARTH_RADIUS_3D + 0.01, 64, 64]} />
          <meshBasicMaterial map={textures.clouds} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
