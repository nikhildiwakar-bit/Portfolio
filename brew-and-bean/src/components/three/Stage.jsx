import { Component, createContext, useContext, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene } from 'three'
import { useIsMobile, usePrefersReducedMotion, webglSupported } from '../../hooks/useMedia'

const StageContext = createContext({ reduced: false, mobile: false })
export const useStage = () => useContext(StageContext)

class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

// Light panels baked into a small reflection map (no HDR download) — gives the ceramic its glossy highlights.
const PANELS = [
  { color: '#ffe8c8', power: 5, pos: [0, 5, 3], rot: [Math.PI / 2, 0, 0], size: [9, 3] },
  { color: '#b87945', power: 2.5, pos: [-5, 2, -1], rot: [0, Math.PI / 2, 0], size: [6, 3] },
  { color: '#fff2dc', power: 2, pos: [5, 1, 2], rot: [0, -Math.PI / 2, 0], size: [5, 3] },
]

function StudioEnv() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const env = new Scene()
    env.background = new Color('#120a06')
    const geos = []
    const mats = []
    PANELS.forEach((p) => {
      const g = new PlaneGeometry(...p.size)
      const m = new MeshBasicMaterial({ color: new Color(p.color).multiplyScalar(p.power), toneMapped: false, side: 2 })
      const mesh = new Mesh(g, m)
      mesh.position.set(...p.pos)
      mesh.rotation.set(...p.rot)
      mesh.lookAt(0, 0, 0)
      env.add(mesh)
      geos.push(g)
      mats.push(m)
    })
    const pmrem = new PMREMGenerator(gl)
    const rt = pmrem.fromScene(env, 0.04)
    scene.environment = rt.texture
    return () => {
      scene.environment = null
      rt.dispose()
      pmrem.dispose()
      geos.forEach((g) => g.dispose())
      mats.forEach((m) => m.dispose())
    }
  }, [gl, scene])
  return null
}

/** Lightweight idle float/bob + sway for any child group. */
export function Float({ children, speed = 1, floatIntensity = 1, rotationIntensity = 1 }) {
  const ref = useRef()
  const phase = useRef(Math.random() * 10).current
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase
    ref.current.position.y = Math.sin(t) * 0.15 * floatIntensity
    ref.current.rotation.x = Math.cos(t * 0.7) * 0.15 * rotationIntensity
    ref.current.rotation.z = Math.sin(t * 0.5) * 0.15 * rotationIntensity
  })
  return <group ref={ref}>{children}</group>
}

/** Studio lighting rig + reflections. */
export function StudioLights({ warm = '#ffd6a0', rim = '#b87945' }) {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 6, 4]} intensity={2.4} color={warm} />
      <pointLight position={[-4, 3, -3]} intensity={30} color={rim} />
      <StudioEnv />
    </>
  )
}

/**
 * Shared canvas wrapper: lazy WebGL, pauses when off-screen or reduced-motion,
 * lowers pixel ratio on phones, and falls back to `fallback` if WebGL is missing/crashes.
 */
export default function Stage({ children, fallback, camera = { position: [0, 2.6, 7], fov: 32 }, className = '' }) {
  const wrap = useRef(null)
  const [visible, setVisible] = useState(true)
  const [ready, setReady] = useState(false)
  const [supported] = useState(webglSupported)
  const reduced = usePrefersReducedMotion()
  const mobile = useIsMobile()

  useEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  if (!supported) return <div className={className}>{fallback}</div>

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-100'}`} aria-hidden="true">
        {fallback}
      </div>
      <Boundary fallback={<div className="absolute inset-0">{fallback}</div>}>
        <Canvas
          dpr={mobile ? [1, 1.5] : [1, 2]}
          camera={camera}
          frameloop={visible && !reduced ? 'always' : 'demand'}
          gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
          onCreated={() => setReady(true)}
          className={`!absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
          aria-hidden="true"
        >
          <StageContext.Provider value={{ reduced, mobile }}>{children}</StageContext.Provider>
        </Canvas>
      </Boundary>
    </div>
  )
}
