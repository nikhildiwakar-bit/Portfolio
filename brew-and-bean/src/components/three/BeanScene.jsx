import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, MathUtils } from 'three'
import Stage, { Float, StudioLights, useStage } from './Stage'
import Bean from './Bean'
import Steam from './Steam'

// green cherry-seed → dried → light roast → medium → dark roast
const STOPS = ['#718a3c', '#b9a24e', '#8f5a2a', '#573018', '#22110a'].map((c) => new Color(c))
const tmp = new Color()

function colorAt(p) {
  const f = MathUtils.clamp(p, 0, 1) * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(f))
  return tmp.lerpColors(STOPS[i], STOPS[i + 1], f - i)
}

function Journey({ progress }) {
  const { reduced } = useStage()
  const body = useRef()
  const group = useRef()
  const light = useRef()
  const heatRef = useRef(0)

  useFrame((state, dt) => {
    const p = progress.get()
    body.current?.color.copy(colorAt(p))
    // roasting heat glow peaks in the middle of the journey
    const heat = Math.max(0, 1 - Math.abs(p - 0.7) * 3.2)
    if (light.current) light.current.intensity = 4 + heat * 24
    heatRef.current = heat
    if (reduced) return
    group.current.rotation.y = MathUtils.damp(group.current.rotation.y, p * Math.PI * 3 + state.clock.elapsedTime * 0.25, 4, dt)
    group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.15 + 0.25
    const s = 1.5 + Math.sin(p * Math.PI) * 0.45
    group.current.scale.setScalar(MathUtils.damp(group.current.scale.x, s, 4, dt))
  })

  return (
    <>
      <pointLight ref={light} position={[0, -1.6, 2]} color="#ff7a2a" distance={12} />
      <Float speed={1.4} floatIntensity={0.6} rotationIntensity={0.1}>
        <group ref={group} scale={1.5}>
          <Bean bodyRef={body} color="#718a3c" />
        </group>
      </Float>
      <Steam position={[0, 0.9, 0]} width={0.8} height={1.7} count={8} color="#ffe9cf" strength={() => 0.25 + heatRef.current} />
    </>
  )
}

export default function BeanScene({ progress, fallback }) {
  return (
    <Stage fallback={fallback} className="h-full w-full" camera={{ position: [0, 0, window.innerWidth < 768 ? 6.6 : 9], fov: 34 }}>
      <StudioLights />
      <Journey progress={progress} />
    </Stage>
  )
}
