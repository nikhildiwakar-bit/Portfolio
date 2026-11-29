import { useMemo } from 'react'
import { DoubleSide, SplineCurve, Vector2 } from 'three'
import { coffeeTexture, shadowTexture } from './textures'

const smooth = (pts, n = 70) =>
  new SplineCurve(pts.map(([x, y]) => new Vector2(x, y))).getPoints(n).map((p) => new Vector2(Math.max(0, p.x), p.y))

// Cup wall: outside → rim → inside (revolved around Y).
const CUP = [[0, 0], [0.5, 0], [0.6, 0.05], [0.82, 0.36], [0.98, 0.86], [1.08, 1.3], [1.12, 1.56], [1.08, 1.62], [1.02, 1.58], [1.0, 1.48], [0.93, 1.0], [0.76, 0.5], [0.55, 0.24], [0, 0.2]]
const SAUCER = [[0, 0], [1.3, 0], [1.75, 0.06], [2.02, 0.2], [2.1, 0.26], [2.07, 0.29], [1.95, 0.25], [1.5, 0.13], [1.05, 0.11], [0, 0.11]]

const ceramic = { color: '#f5ebdd', roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide }

/** Procedural ceramic cup + saucer with a textured coffee surface. */
export default function Cup({ tex = 'latte', ...props }) {
  const cupPts = useMemo(() => smooth(CUP), [])
  const saucerPts = useMemo(() => smooth(SAUCER, 40), [])
  const map = useMemo(() => coffeeTexture(tex), [tex])
  const shadow = useMemo(() => shadowTexture(), [])

  return (
    <group {...props}>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
        <planeGeometry args={[7.5, 7.5]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      <mesh>
        <latheGeometry args={[saucerPts, 72]} />
        <meshPhysicalMaterial {...ceramic} />
      </mesh>
      <group position={[0, 0.11, 0]}>
        <mesh>
          <latheGeometry args={[cupPts, 72]} />
          <meshPhysicalMaterial {...ceramic} />
        </mesh>
        <mesh position={[1.1, 0.86, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1.15, 1]}>
          <torusGeometry args={[0.4, 0.09, 20, 40, Math.PI]} />
          <meshPhysicalMaterial {...ceramic} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 1.36, 0]}>
          <circleGeometry args={[0.96, 64]} />
          <meshPhysicalMaterial map={map} roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.25} />
        </mesh>
      </group>
    </group>
  )
}
