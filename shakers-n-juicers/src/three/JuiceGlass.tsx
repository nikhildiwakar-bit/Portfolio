import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { glowDot, limeSlice, mangoSkin, peelBump, strawberrySkin } from './textures'

type Quality = 'high' | 'low'
const pointer = { x: 0, y: 0 }

function Env() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => { scene.environment = null; env.dispose(); pm.dispose() }
  }, [gl, scene])
  return null
}

/** Bobbing / drifting wrapper with depth-based mouse parallax */
function Floaty({ children, position, speed = 1, amp = 0.25, depth = 1, spin = 0.4 }: { children: ReactNode; position: [number, number, number]; speed?: number; amp?: number; depth?: number; spin?: number }) {
  const ref = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const ph = useMemo(() => Math.random() * 6.28, [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime * speed + ph
    if (ref.current) {
      const tx = position[0] + pointer.x * 0.5 * depth
      const ty = position[1] + Math.sin(t) * amp + pointer.y * 0.35 * depth
      ref.current.position.x += (tx - ref.current.position.x) * Math.min(1, dt * 3)
      ref.current.position.y += (ty - ref.current.position.y) * Math.min(1, dt * 6)
    }
    if (inner.current) { inner.current.rotation.y += dt * spin; inner.current.rotation.x = Math.sin(t * 0.7) * 0.3 }
  })
  return (
    <group ref={ref} position={position}>
      <group ref={inner}>{children}</group>
    </group>
  )
}

const glassMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false })
const iceMat = new THREE.MeshPhysicalMaterial({ color: '#dff6ff', transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.8 })

function Glass({ segments }: { segments: number }) {
  const { outer, liquid, foam } = useMemo(() => {
    const o: THREE.Vector2[] = [
      [0.0, 0.0], [0.55, 0.0], [0.7, 0.06], [0.74, 0.14], [0.8, 1.0], [0.9, 2.0], [1.0, 3.0], [1.03, 3.04], [1.0, 3.08],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    const outer = new THREE.LatheGeometry(o, segments)
    const l: THREE.Vector2[] = [[0, 0.16], [0.68, 0.16], [0.78, 1.0], [0.88, 2.0], [0.94, 2.62], [0, 2.62]].map(([x, y]) => new THREE.Vector2(x, y))
    const liquid = new THREE.LatheGeometry(l, segments)
    // layered colours: mango → orange → watermelon, softly blended
    const stops = [
      { y: 0.16, c: new THREE.Color('#FFC83D') },
      { y: 1.0, c: new THREE.Color('#FFA21A') },
      { y: 1.7, c: new THREE.Color('#FF6A1F') },
      { y: 2.62, c: new THREE.Color('#FF3D5A') },
    ]
    const pos = liquid.attributes.position
    const col = new Float32Array(pos.count * 3)
    const tmp = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      let k = 0
      while (k < stops.length - 2 && y > stops[k + 1].y) k++
      const a = stops[k], b = stops[k + 1]
      const f = THREE.MathUtils.smoothstep(y, a.y, b.y)
      tmp.copy(a.c).lerp(b.c, f)
      col.set([tmp.r, tmp.g, tmp.b], i * 3)
    }
    liquid.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const foam = new THREE.CircleGeometry(0.94, segments)
    return { outer, liquid, foam }
  }, [segments])

  const ice = [[-0.3, 2.1, 0.1, 0.4], [0.35, 2.35, -0.2, 0.55], [0.1, 1.55, 0.3, 0.9], [-0.35, 1.2, -0.25, 1.4]] as const
  const cubes = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    cubes.current.forEach((m, i) => {
      if (!m) return
      const t = clock.elapsedTime
      m.position.y = ice[i][1] + Math.sin(t * 1.2 + i) * 0.04
      m.rotation.y = ice[i][3] + t * 0.15
    })
  })

  return (
    <group position={[0, -1.5, 0]}>
      <mesh geometry={liquid} renderOrder={1}>
        <meshStandardMaterial vertexColors roughness={0.28} metalness={0} emissive="#ff5a1a" emissiveIntensity={0.18} envMapIntensity={0.8} />
      </mesh>
      <mesh geometry={foam} rotation-x={-Math.PI / 2} position-y={2.625} renderOrder={1}>
        <meshStandardMaterial color="#ff7a63" roughness={0.5} emissive="#ff3d5a" emissiveIntensity={0.2} />
      </mesh>
      {ice.map((c, i) => (
        <mesh key={i} ref={(m) => { cubes.current[i] = m }} position={[c[0], c[1], c[2]]} rotation={[0.4, c[3], 0.2]} material={iceMat} renderOrder={2}>
          <boxGeometry args={[0.46, 0.46, 0.46]} />
        </mesh>
      ))}
      <mesh geometry={outer} material={glassMat} renderOrder={3} />
      {/* straw */}
      <mesh position={[0.28, 2.6, 0]} rotation={[0, 0, -0.22]}>
        <cylinderGeometry args={[0.055, 0.055, 3.2, 12]} />
        <meshStandardMaterial color="#9BDB3A" roughness={0.35} />
      </mesh>
      {/* lime slice on rim */}
      <mesh position={[0.95, 3.0, 0.1]} rotation={[0.2, 0.4, -1.2]}>
        <cylinderGeometry args={[0.42, 0.42, 0.06, 32]} />
        <meshStandardMaterial map={useMemo(() => limeSlice(), [])} roughness={0.5} />
      </mesh>
    </group>
  )
}

function Orange() {
  const bump = useMemo(() => peelBump(), [])
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.5, 40, 40]} />
        <meshStandardMaterial color="#FF8A1F" roughness={0.55} bumpMap={bump} bumpScale={0.9} emissive="#ff6a00" emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, 0.3]} scale={[1, 0.6, 1]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color="#3d8f2a" />
      </mesh>
    </group>
  )
}

function Strawberry() {
  const skin = useMemo(() => strawberrySkin(), [])
  const geo = useMemo(() => {
    const pts = [[0, -0.55], [0.1, -0.5], [0.3, -0.3], [0.45, 0.05], [0.47, 0.25], [0.36, 0.42], [0.1, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(pts, 36)
  }, [])
  return (
    <group rotation={[0.3, 0, 0.35]}>
      <mesh geometry={geo}>
        <meshStandardMaterial map={skin} roughness={0.4} emissive="#d4122f" emissiveIntensity={0.12} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.cos((i / 5) * 6.28) * 0.12, 0.52, Math.sin((i / 5) * 6.28) * 0.12]} rotation={[Math.sin((i / 5) * 6.28) * 0.9, 0, -Math.cos((i / 5) * 6.28) * 0.9]}>
          <coneGeometry args={[0.1, 0.3, 6]} />
          <meshStandardMaterial color="#3fae2a" roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

function WatermelonSlice() {
  const seeds = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: Math.PI * (0.15 + 0.7 * (i / 8)), r: 0.25 + (i % 3) * 0.14 })), [])
  return (
    <group rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.8, 0.8, 0.22, 40, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#2f9e44" roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.001, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.235, 40, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#FF3D5A" roughness={0.3} emissive="#ff2040" emissiveIntensity={0.15} side={THREE.DoubleSide} />
      </mesh>
      {/* flat faces */}
      {[0.1185, -0.1185].map((y, k) => (
        <mesh key={k} position={[0, y, 0]} rotation={[k ? Math.PI / 2 : -Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.72, 40, 0, Math.PI]} />
          <meshStandardMaterial color="#FF4A63" roughness={0.3} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {seeds.map((s, i) => (
        <mesh key={i} position={[Math.cos(s.a) * s.r, 0.125, -Math.sin(s.a) * s.r]} scale={[1, 0.4, 1.5]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#1b1b1b" />
        </mesh>
      ))}
    </group>
  )
}

function Mango() {
  const map = useMemo(() => mangoSkin(), [])
  return (
    <group rotation={[0.2, 0, -0.5]} scale={[1, 1.25, 0.8]}>
      <mesh>
        <sphereGeometry args={[0.46, 40, 40]} />
        <meshStandardMaterial map={map} roughness={0.38} emissive="#ff9a1a" emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0.02, 0.48, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.12, 8]} />
        <meshStandardMaterial color="#5a7a1a" />
      </mesh>
    </group>
  )
}

function IceCube({ s = 0.5 }: { s?: number }) {
  return (
    <mesh material={iceMat} rotation={[0.5, 0.4, 0.2]}>
      <boxGeometry args={[s, s, s]} />
    </mesh>
  )
}

/** Looping liquid splash: droplets thrown out of the glass in arcs */
function Splash({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const data = useMemo(
    () => Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2
      const sp = 0.4 + Math.random() * 1.1
      return { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: 3.2 + Math.random() * 2.6, off: Math.random() * 3.4, s: 0.05 + Math.random() * 0.11 }
    }),
    [count],
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const LIFE = 3.4
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    data.forEach((d, i) => {
      const t = (clock.elapsedTime + d.off) % LIFE
      const y = 1.4 + d.vy * t * 0.55 - 2.6 * t * t * 0.55
      const k = Math.max(0, Math.min(1, (y + 3) / 1.5))
      dummy.position.set(d.vx * t * 0.7, y, d.vz * t * 0.7 + 0.3)
      const sc = d.s * (y < -0.4 ? 0 : 1) * k
      dummy.scale.setScalar(sc)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshPhysicalMaterial color="#ff8a1f" roughness={0.1} clearcoat={1} emissive="#ff5a1a" emissiveIntensity={0.35} transparent opacity={0.92} />
    </instancedMesh>
  )
}

function Sparkles({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null)
  const tex = useMemo(() => glowDot(), [])
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 9
      p[i * 3 + 1] = (Math.random() - 0.5) * 7
      p[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return g
  }, [count])
  useFrame((_, dt) => {
    if (ref.current) { ref.current.rotation.y += dt * 0.03; ref.current.position.y = Math.sin(performance.now() / 4000) * 0.15 }
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={tex} size={0.22} transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  )
}

function Scene({ quality }: { quality: Quality }) {
  const group = useRef<THREE.Group>(null)
  const width = useThree((s) => s.viewport.width)
  const hi = quality === 'high'
  const spread = Math.min(1, width / 8.2)
  useFrame((_, dt) => {
    if (!group.current) return
    group.current.rotation.y += dt * 0.35
    const ty = pointer.x * 0.5
    group.current.rotation.z += (-pointer.x * 0.08 - group.current.rotation.z) * Math.min(1, dt * 3)
    group.current.rotation.x += (pointer.y * 0.12 - group.current.rotation.x) * Math.min(1, dt * 3)
    void ty
  })
  const S = (x: number, y: number, z: number): [number, number, number] => [x * spread, y, z]
  return (
    <>
      <Env />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 5]} intensity={2.2} color="#fff1d6" />
      <pointLight position={[-4, 1, 3]} intensity={25} color="#FF7A1A" distance={14} />
      <pointLight position={[4, -2, -3]} intensity={30} color="#FF3D5A" distance={14} />
      <pointLight position={[0, 4, -4]} intensity={20} color="#9BDB3A" distance={12} />
      <group scale={Math.max(0.62, Math.min(1, spread + 0.1))}>
        <group ref={group} position={[0, -0.1, 0]}>
          <Glass segments={hi ? 64 : 36} />
        </group>
        <Splash count={hi ? 34 : 16} />
        <Floaty position={S(-2.5, 1.6, 1.2)} speed={0.9} depth={1.4}><Orange /></Floaty>
        <Floaty position={S(2.5, 1.9, 0.8)} speed={1.1} depth={1.2}><Strawberry /></Floaty>
        <Floaty position={S(2.7, -1.5, 1.4)} speed={0.8} depth={1.6} spin={0.25}><WatermelonSlice /></Floaty>
        <Floaty position={S(-2.6, -1.4, 0.9)} speed={1} depth={1.3}><Mango /></Floaty>
        <Floaty position={S(-1.2, 2.5, -1)} speed={1.3} depth={0.8}><IceCube s={0.42} /></Floaty>
        {hi && <Floaty position={S(1.5, -2.3, 1.8)} speed={1.2} depth={1.8}><IceCube s={0.34} /></Floaty>}
        {hi && <Floaty position={S(-3.4, 0.2, -0.5)} speed={0.7} depth={0.9}><IceCube s={0.3} /></Floaty>}
      </group>
      <Sparkles count={hi ? 140 : 50} />
    </>
  )
}

export default function JuiceGlass({ quality, active }: { quality: Quality; active: boolean }) {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2
      pointer.y = -(e.clientY / window.innerHeight - 0.5) * 2
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={quality === 'high' ? [1, 1.75] : [1, 1.25]}
      camera={{ position: [0, 0.2, 8.2], fov: 34 }}
      gl={{ antialias: quality === 'high', alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.setClearColor(0x000000, 0) }}
      aria-label="3D rotating glass of fruit juice with floating fruit"
    >
      <Scene quality={quality} />
    </Canvas>
  )
}
