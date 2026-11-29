import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useRef } from 'react'
import { CATEGORIES, PRICES, type Product } from '../data/content'
import { useOrder } from '../hooks/useOrder'
import { rupee } from '../lib/utils'
import { FramedPhoto } from './Photo'

export default function ProductCard({ p }: { p: Product }) {
  const { add } = useOrder()
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), { stiffness: 180, damping: 18 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 180, damping: 18 })
  const price = PRICES[p.id]

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return
    const r = ref.current!.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const reset = () => { mx.set(0); my.set(0) }
  const cat = CATEGORIES.find((c) => c.id === p.category)?.label

  return (
    <motion.article layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} style={{ perspective: 1000 }} className="h-full">
      <motion.div ref={ref} onPointerMove={onMove} onPointerLeave={reset} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className="paper group flex h-full flex-col overflow-hidden rounded-[22px] bg-paper ring-1 ring-ink/5 transition-shadow duration-500 hover:shadow-[0_34px_60px_-28px_rgba(22,40,31,.5)]">
        <div className="relative">
          <FramedPhoto name={p.photo} alt={p.name} ratio="4/5" />
          {p.featured && <span className="absolute left-3 top-3 z-[2] rounded-full bg-melon px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-white">Popular</span>}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.18em] text-melon">{cat}</p>
          <h3 className="mt-1.5 font-display text-[1.35rem] font-semibold leading-snug text-forest">{p.name}</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/65">{p.blurb}</p>
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink/10 pt-4">
            <div>
              <p className="font-display text-xl font-semibold text-forest" aria-label={price == null ? 'Price on request' : `${price} rupees`}>{rupee(price)}</p>
              {price == null && <p className="text-[11px] text-ink/50">Price on request</p>}
            </div>
            <button onClick={() => add(p.id, p.name)} className="btn btn-dark !px-4 !py-2.5" aria-label={`Add ${p.name} to order list`}><Plus size={15} /> Add</button>
          </div>
        </div>
      </motion.div>
    </motion.article>
  )
}
