import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { softTexture } from './textures'

/** Soft billboard puffs that rise, sway, grow and fade. `strength()` (0–1) scales visibility. */
export default function Steam({ count = 7, position = [0, 1.6, 0], width = 0.5, height = 2.2, strength = () => 1, color = '#fff2de' }) {
  const map = useMemo(() => softTexture(), [])
  const refs = useRef([])
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ phase: i / count, sway: Math.random() * 6, x: (Math.random() - 0.5) * width })), [count, width])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const k = strength()
    seeds.forEach((s, i) => {
      const sp = refs.current[i]
      if (!sp) return
      const life = (t * 0.16 + s.phase) % 1
      sp.position.set(s.x + Math.sin(t * 0.9 + s.sway) * 0.18 * (0.4 + life), life * height, Math.cos(t * 0.7 + s.sway) * 0.1)
      const sc = 0.55 + life * 1.3
      sp.scale.set(sc, sc * 1.3, 1)
      sp.material.opacity = Math.sin(life * Math.PI) ** 1.5 * 0.34 * k
    })
  })

  return (
    <group position={position}>
      {seeds.map((_, i) => (
        <sprite key={i} ref={(el) => (refs.current[i] = el)}>
          <spriteMaterial map={map} transparent opacity={0} depthWrite={false} color={color} />
        </sprite>
      ))}
    </group>
  )
}
