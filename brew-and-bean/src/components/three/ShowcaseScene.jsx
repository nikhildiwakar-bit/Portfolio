import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'
import Stage, { Float, StudioLights, useStage } from './Stage'
import Cup from './Cup'
import Bean from './Bean'
import Steam from './Steam'

function Model({ tex, drag }) {
  const { reduced } = useStage()
  const spin = useRef()
  const beans = useRef()
  useFrame((state, dt) => {
    if (reduced) return
    const d = drag.current
    if (!d.down) d.y += dt * 0.35 + d.v // idle auto-rotate + inertia
    d.v *= 0.94
    spin.current.rotation.y = MathUtils.damp(spin.current.rotation.y, d.y, 8, dt)
    spin.current.rotation.x = MathUtils.damp(spin.current.rotation.x, 0.28 + d.x, 8, dt)
    beans.current.rotation.y += dt * 0.25
  })
  return (
    <group position={[0, -1, 0]}>
      <group ref={spin} rotation={[0.28, 0.6, 0]}>
        <Float speed={1.6} floatIntensity={0.35} rotationIntensity={0.05}>
          <Cup tex={tex} />
          <Steam position={[0, 1.7, 0]} count={6} height={1.6} />
        </Float>
      </group>
      <group ref={beans}>
        <Bean position={[2.6, 0.35, 0.6]} rotation={[1, 0.4, 0.8]} scale={0.8} />
        <Bean position={[-2.5, 0.25, 1]} rotation={[0.5, 1.4, 0.3]} scale={0.65} />
        <Bean position={[2.2, 0.2, -1.8]} rotation={[0.2, 2, 1.3]} scale={0.55} />
      </group>
    </group>
  )
}

/** Drag (horizontally) to spin the cup; the page can still be scrolled vertically on touch. */
export default function ShowcaseScene({ tex, fallback }) {
  const drag = useRef({ y: 0.6, x: 0, v: 0, down: false, last: 0 })

  const onDown = (e) => {
    drag.current.down = true
    drag.current.last = e.clientX
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d.down) return
    const dx = e.clientX - d.last
    d.last = e.clientX
    d.y += dx * 0.012
    d.v = dx * 0.002
  }
  const onUp = () => { drag.current.down = false }

  return (
    <div
      className="h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={onUp}
    >
      <Stage fallback={fallback} className="h-full w-full" camera={{ position: [0, 3.6, 12], fov: 32 }}>
        <StudioLights />
        <Model tex={tex} drag={drag} />
      </Stage>
    </div>
  )
}
