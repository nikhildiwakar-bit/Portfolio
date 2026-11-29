import { Canvas } from '@react-three/fiber'
import { StudioLights } from './Stage'
import Cup from './Cup'
import Glass from './Glass'
import Bean from './Bean'
import Steam from './Steam'

// Seeded so the bean pile renders identically every time.
const rand = (() => {
  let s = 7
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
})()
const PILE = Array.from({ length: 100 }, (_, i) => {
  const a = rand() * Math.PI * 2
  const r = i < 16 ? rand() * 1.4 : Math.sqrt(rand()) * 3.6
  return { p: [Math.cos(a) * r, rand() * 0.4, Math.sin(a) * r], r: [Math.PI / 2 + (rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.8], s: 0.85 + rand() * 0.3 }
})

/**
 * Offscreen "photo studio": `?render=cup&tex=latte`, `?render=glass&milk=1`, `?render=beans`.
 * scripts/render-images.cjs screenshots #shot for each product and saves the result under public/images.
 */
export default function RenderStudio({ params }) {
  const kind = params.get('render')
  const tex = params.get('tex') || 'latte'
  const milk = params.get('milk') === '1'
  const cam = { cup: { position: [0, 4.2, 9.4], look: [0, 0.55, 0] }, glass: { position: [0, 3.0, 8.6], look: [0, 1.3, 0] }, beans: { position: [0, 12.5, 5], look: [0, 0, 0] } }[kind]

  return (
    <div id="shot" style={{ width: 1000, height: 1250, background: 'radial-gradient(ellipse at 50% 38%, #5a3a26 0%, #2b1710 48%, #120a06 100%)' }}>
      <Canvas
        dpr={1}
        frameloop="always"
        gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true }}
        camera={{ position: cam.position, fov: 30 }}
        onCreated={({ camera }) => { camera.lookAt(...cam.look); window.__ready = true }}
      >
        <StudioLights />
        {kind === 'cup' && (
          <group rotation={[0.1, 0.55, 0]}>
            <Cup tex={tex} />
            <Steam position={[0, 1.7, 0]} count={9} height={2} />
          </group>
        )}
        {kind === 'glass' && <Glass milk={milk} rotation={[0, 0.4, 0]} />}
        {kind === 'beans' && PILE.map((b, i) => <Bean key={i} position={b.p} rotation={b.r} scale={b.s} />)}
      </Canvas>
    </div>
  )
}
