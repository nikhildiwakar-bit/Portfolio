import { useMemo } from 'react'
import { DoubleSide, SplineCurve, Vector2 } from 'three'
import { shadowTexture } from './textures'

const lathe = (pts, n = 40) =>
  new SplineCurve(pts.map(([x, y]) => new Vector2(x, y))).getPoints(n).map((p) => new Vector2(Math.max(0, p.x), p.y))

const GLASS = [[0, 0.02], [0.62, 0.02], [0.72, 0.06], [0.8, 1.3], [0.86, 2.7], [0.82, 2.72], [0.78, 2.64], [0.7, 1.3], [0.62, 0.16], [0, 0.14]]

const CUBES = [
  { p: [-0.2, 2.15, 0.15], r: [0.3, 0.6, 0.2], s: 0.5 },
  { p: [0.28, 2.3, -0.2], r: [0.7, 0.2, 0.5], s: 0.48 },
  { p: [0.1, 1.7, 0.3], r: [0.2, 0.9, 0.7], s: 0.5 },
  { p: [-0.3, 1.55, -0.25], r: [0.9, 0.4, 0.1], s: 0.46 },
  { p: [0.3, 1.1, 0.1], r: [0.4, 0.3, 0.8], s: 0.44 },
]

/** Tall glass with ice and a straw. `milk` adds a creamy upper layer (iced latte style). */
export default function Glass({ milk = false, ...props }) {
  const body = useMemo(() => lathe(GLASS), [])
  const shadow = useMemo(() => shadowTexture(), [])
  const level = milk ? 1.35 : 2.2
  const fill = useMemo(() => lathe([[0, 0.18], [0.56, 0.18], [0.66, level]], 20), [level])
  const top = useMemo(() => lathe([[0, 1.35], [0.67, 1.35], [0.74, 2.2]], 20), [])

  return (
    <group {...props}>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.04, 0]}>
        <planeGeometry args={[6, 6]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[1.25, 1.25, 0.06, 64]} />
        <meshStandardMaterial color="#2b1710" roughness={0.6} />
      </mesh>
      <mesh>
        <latheGeometry args={[fill, 48]} />
        <meshStandardMaterial color={milk ? '#2a140a' : '#1d0e07'} roughness={0.2} />
      </mesh>
      {milk && (
        <mesh>
          <latheGeometry args={[top, 48]} />
          <meshStandardMaterial color="#d8b78c" roughness={0.35} />
        </mesh>
      )}
      <mesh rotation-x={-Math.PI / 2} position={[0, 2.2, 0]}>
        <circleGeometry args={[0.8, 48]} />
        <meshStandardMaterial color={milk ? '#e6c9a0' : '#2a140a'} roughness={0.2} />
      </mesh>
      {CUBES.map((c, i) => (
        <mesh key={i} position={c.p} rotation={c.r} scale={c.s}>
          <boxGeometry args={[1, 1, 1]} />
          <meshPhysicalMaterial color="#f4f0ea" transparent opacity={0.42} roughness={0.08} clearcoat={1} />
        </mesh>
      ))}
      <mesh position={[0.22, 1.75, -0.05]} rotation={[0.04, 0, -0.1]}>
        <cylinderGeometry args={[0.055, 0.055, 3.3, 16]} />
        <meshStandardMaterial color="#6b705c" roughness={0.6} />
      </mesh>
      <mesh>
        <latheGeometry args={[body, 64]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.2} roughness={0.04} clearcoat={1} clearcoatRoughness={0.03} side={DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  )
}
