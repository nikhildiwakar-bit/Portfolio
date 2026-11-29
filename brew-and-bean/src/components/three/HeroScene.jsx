import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import Stage, { Float, StudioLights, useStage } from './Stage'
import Cup from './Cup'
import Bean from './Bean'
import Steam from './Steam'
import { pointer } from '../../hooks/pointer'

const BEANS = [
  { p: [-2.6, 2.4, 0.8], r: [0.4, 1, 0.3], s: 0.62, d: 1 },
  { p: [2.9, 3.2, -0.6], r: [1.2, 0.2, 0.9], s: 0.5, d: 0.5 },
  { p: [-3.2, 0.5, -0.8], r: [0.2, 2, 1.4], s: 0.46, d: 0.4 },
  { p: [3.2, 0.7, 1.2], r: [1.5, 0.5, 0.2], s: 0.7, d: 1.2 },
  { p: [-1.2, 3.8, -1.4], r: [0.9, 0.9, 0.5], s: 0.36, d: 0.3 },
  { p: [1.4, 4.2, 0.4], r: [0.3, 2.4, 1.1], s: 0.42, d: 0.7 },
  { p: [-2.0, -0.3, 1.8], r: [1.0, 0.3, 1.7], s: 0.55, d: 1.4 },
  { p: [2.1, -0.2, -1.2], r: [0.6, 1.5, 0.4], s: 0.4, d: 0.5 },
  { p: [0.2, 4.9, -0.8], r: [1.3, 0.1, 0.8], s: 0.3, d: 0.3 },
  { p: [-3.7, 2.1, 0.2], r: [0.5, 0.7, 2.1], s: 0.38, d: 0.5 },
]

function Rig() {
  const { reduced, mobile } = useStage()
  const group = useRef()
  const cup = useRef()
  const beans = useRef()
  const list = useMemo(() => (mobile ? BEANS.slice(0, 5) : BEANS), [mobile])

  useFrame((state, dt) => {
    const g = group.current
    if (!g || reduced) return
    const t = state.clock.elapsedTime
    const px = mobile ? 0 : pointer.x
    const py = mobile ? 0 : pointer.y
    const scroll = Math.min(window.scrollY, 900)
    // intro scale-in
    const s = MathUtils.damp(g.scale.x, 1, 2.5, dt)
    g.scale.setScalar(s)
    // mouse perspective + scroll parallax
    g.rotation.y = MathUtils.damp(g.rotation.y, px * 0.35, 3, dt)
    g.rotation.x = MathUtils.damp(g.rotation.x, py * 0.14, 3, dt)
    g.position.y = MathUtils.damp(g.position.y, -scroll * 0.0035, 4, dt)
    // cup sways like it is floating on air
    cup.current.rotation.y = 0.55 + Math.sin(t * 0.4) * 0.3
    cup.current.rotation.z = Math.sin(t * 0.55) * 0.03
    // beans drift opposite the cursor for depth
    beans.current.position.x = MathUtils.damp(beans.current.position.x, -px * 0.45, 2.5, dt)
    beans.current.position.y = MathUtils.damp(beans.current.position.y, py * 0.25 + scroll * 0.0018, 2.5, dt)
  })

  return (
    <group ref={group} scale={reduced ? 1 : 0.01} position={[0, -1.1, 0]}>
      <group ref={cup} rotation={[0.18, 0.55, 0]}>
        <Float speed={1.5} rotationIntensity={0.12} floatIntensity={0.55} floatingRange={[-0.08, 0.12]}>
          <Cup tex="latte" />
          <Steam position={[0, 1.7, 0]} height={1.7} />
        </Float>
      </group>
      <group ref={beans}>
        {list.map((b, i) => (
          <Float key={i} speed={1 + b.d * 0.5} rotationIntensity={1.4} floatIntensity={1.2}>
            <Bean position={[b.p[0] * 0.68, b.p[1] * 0.9, b.p[2]]} rotation={b.r} scale={b.s * 1.2} />
          </Float>
        ))}
      </group>
    </group>
  )
}

export default function HeroScene({ fallback }) {
  return (
    <Stage fallback={fallback} className="h-full w-full" camera={{ position: [0, 3.2, 13.5], fov: 32 }}>
      <StudioLights />
      <Rig />
    </Stage>
  )
}
