import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useMemo, useRef } from 'react'
import { photo } from '../data/content'

/**
 * The real juice photo, shown whole, brought to life in 3D space:
 * auto camera sway + mouse tilt, depth parallax, light sweep, floating droplets, rising bubbles, ice glints.
 */
export default function JuiceScene() {
  const p = photo('juice-scene')
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const cfg = { stiffness: 80, damping: 16 }
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), cfg)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), cfg)
  const ix = useSpring(useTransform(mx, [-0.5, 0.5], [16, -16]), cfg)
  const iy = useSpring(useTransform(my, [-0.5, 0.5], [12, -12]), cfg)
  const bubbles = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ l: 36 + ((i * 29) % 32), s: 4 + ((i * 7) % 10), d: 4.5 + ((i * 3) % 6), dl: (i * 0.7) % 6 })), [])
  const drops = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ l: 22 + ((i * 41) % 58), t: 3 + ((i * 17) % 30), s: 5 + ((i * 5) % 8), d: 3 + ((i * 2) % 4), dl: (i * 0.5) % 4 })), [])

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  return (
    <div style={{ perspective: 1100 }} onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0) }} data-cursor="">
      <div className="scene-sway" style={{ transformStyle: 'preserve-3d' }}>
        <motion.div ref={ref} style={{ rotateX: rx, rotateY: ry, aspectRatio: `${p.w}/${p.h}`, transformStyle: 'preserve-3d' }} className="relative overflow-hidden rounded-[28px] shadow-[0_50px_90px_-30px_rgba(0,0,0,.8)] ring-1 ring-white/10">
          {/* photo layer (moves against the tilt for depth) */}
          <motion.div style={{ x: ix, y: iy }} className="absolute -inset-[5%]">
            <img src={p.src} width={p.w} height={p.h} alt="A tall glass of fresh orange juice with a splash, oranges, strawberry and ice cubes" loading="lazy" decoding="async" className="scene-drift h-full w-full object-contain" />
          </motion.div>
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {/* light sweep across the glass */}
            <span className="sweep absolute -top-1/4 h-[150%] w-[22%] -skew-x-[18deg] bg-gradient-to-r from-transparent via-white/30 to-transparent mix-blend-overlay" />
            {/* splash droplets floating near the top */}
            {drops.map((d, i) => (
              <span key={`d${i}`} className="drop absolute rounded-full bg-[radial-gradient(circle_at_30%_30%,#fff,#ffb23a_60%,#f07a1f)]" style={{ left: `${d.l}%`, top: `${d.t}%`, width: d.s, height: d.s, animationDuration: `${d.d}s`, animationDelay: `${d.dl}s` }} />
            ))}
            {/* bubbles rising inside the juice */}
            {bubbles.map((b, i) => (
              <span key={i} className="bubble absolute bottom-[20%] rounded-full bg-white/60" style={{ left: `${b.l}%`, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `${b.dl}s` }} />
            ))}
            {/* ice glints */}
            <span className="glint absolute bottom-[12%] left-[28%] h-3 w-3 rotate-45 bg-white" style={{ clipPath: 'polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)' }} />
            <span className="glint absolute bottom-[40%] right-[6%] h-3 w-3 bg-white" style={{ animationDelay: '2s', clipPath: 'polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)' }} />
          </div>
        </motion.div>
      </div>
    </div>
  )
}
