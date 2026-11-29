import { forwardRef, useMemo } from 'react'
import { CatmullRomCurve3, Vector3 } from 'three'

const A = 0.5
const B = 0.74
const C = 0.38

let grooveCache
const groove = () => {
  if (grooveCache) return grooveCache
  const pts = []
  for (let i = 0; i <= 20; i++) {
    const t = (i / 20) * 2 - 1
    const y = t * B * 0.92
    const x = 0.2 * A * Math.sin(t * Math.PI)
    const z = C * Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (y / B) ** 2)) + 0.004
    pts.push(new Vector3(x, y, z))
  }
  grooveCache = new CatmullRomCurve3(pts)
  return grooveCache
}

/** A coffee bean: scaled ellipsoid with a centre-cut groove. `bodyRef` lets callers recolour it (roast journey). */
const Bean = forwardRef(function Bean({ color = '#3a1d0e', bodyRef, ...props }, ref) {
  const curve = useMemo(groove, [])
  return (
    <group ref={ref} {...props}>
      <mesh scale={[A, B, C]}>
        <sphereGeometry args={[1, 40, 28]} />
        <meshStandardMaterial ref={bodyRef} color={color} roughness={0.42} metalness={0.08} />
      </mesh>
      <mesh>
        <tubeGeometry args={[curve, 48, 0.034, 8, false]} />
        <meshStandardMaterial color="#0c0603" roughness={0.9} />
      </mesh>
    </group>
  )
})

export default Bean
