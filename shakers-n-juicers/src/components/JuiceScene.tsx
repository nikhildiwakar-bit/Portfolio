import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useMemo, useRef } from 'react'
import { photo } from '../data/content'

/** Real photo with life: slow camera drift, mouse parallax and rising bubbles. The photo is shown whole. */
export default function JuiceScene() {
  const p = photo('juice-scene')
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-4, 4]), { stiffness: 90, damping: 18 })
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [3, -3]), { stiffness: 90, damping: 18 })
  const ix = useSpring(useTransform(mx, [-0.5, 0.5], [10, -10]), { stiffness: 90, damping: 18 })
  const iy = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 90, damping: 18 })
  const bubbles = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ l: 34 + ((i * 37) % 38), s: 4 + ((i * 7) % 9), d: 5 + ((i * 3) % 6), dl: (i * 0.9) % 6 })), [])

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  return (
    <div style={{ perspective: 1200 }} onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0) }}>
      <motion.div ref={ref} style={{ rotateX: rx, rotateY: ry, aspectRatio: `${p.w}/${p.h}` }} className="relative overflow-hidden rounded-[28px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.7)] ring-1 ring-white/10">
        <motion.div style={{ x: ix, y: iy }} className="absolute -inset-[4%]">
          <img src={p.src} width={p.w} height={p.h} alt="A tall glass of fresh orange juice with a splash, oranges, strawberry and ice cubes" loading="lazy" decoding="async" className="scene-drift h-full w-full object-contain" />
        </motion.div>
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          {bubbles.map((b, i) => (
            <span key={i} className="bubble absolute bottom-[18%] rounded-full bg-white/60" style={{ left: `${b.l}%`, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `${b.dl}s` }} />
          ))}
          <span className="glint absolute left-[44%] top-[22%] h-24 w-[2px] rotate-[18deg] bg-gradient-to-b from-transparent via-white/70 to-transparent" />
        </div>
      </motion.div>
    </div>
  )
}
