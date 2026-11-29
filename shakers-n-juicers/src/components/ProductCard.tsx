import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { CATEGORIES, img, PRICES, type Product } from '../data/content'
import { useOrder } from '../hooks/useOrder'
import { rupee } from '../lib/utils'
import { FruitArt, type FruitKind } from './FruitArt'

const fallbackKind: Record<string, FruitKind> = { juices: 'orange', shakes: 'strawberry', special: 'lime', cold: 'glass', creams: 'strawberry' }

export default function ProductCard({ p }: { p: Product }) {
  const { add } = useOrder()
  const ref = useRef<HTMLDivElement>(null)
  const [broken, setBroken] = useState(false)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), { stiffness: 200, damping: 18 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-11, 11]), { stiffness: 200, damping: 18 })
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
    <motion.article layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} style={{ perspective: 1000 }} className="group">
      <motion.div ref={ref} onPointerMove={onMove} onPointerLeave={reset} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className="relative flex h-full flex-col overflow-hidden rounded-[28px] bg-white p-3 shadow-card ring-1 ring-forest-900/5 transition-shadow duration-500 hover:shadow-[0_40px_70px_-30px_rgba(255,90,30,.55)]">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[20px]" style={{ background: `linear-gradient(160deg, ${p.accent}33, ${p.accent}11)`, transform: 'translateZ(30px)' }}>
          {p.image && !broken ? (
            <img src={img(p.image)} alt={p.name} loading="lazy" width={582} height={756} onError={() => setBroken(true)} className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
          ) : (
            <div className="grid h-full w-full place-items-center">
              <FruitArt kind={fallbackKind[p.category]} size={150} className="float" />
              <span className="absolute bottom-3 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-forest-900/70">Photo coming soon</span>
            </div>
          )}
          {p.featured && <span className="absolute left-3 top-3 rounded-full bg-gradient-to-r from-orange to-melon px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-md">Popular</span>}
          <span className="absolute bottom-3 right-3 rounded-full bg-forest-900/70 px-3 py-1 text-[11px] font-medium text-coconut backdrop-blur">{cat}</span>
        </div>
        <div className="flex flex-1 flex-col px-2 pb-2 pt-5" style={{ transform: 'translateZ(20px)' }}>
          <h3 className="font-display text-xl font-extrabold leading-tight">{p.name}</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-forest-900/65">{p.blurb}</p>
          <div className="mt-5 flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-extrabold text-orange-600" aria-label={price == null ? 'Price on request' : `${price} rupees`}>{rupee(price)}</p>
              {price == null && <p className="text-[11px] text-forest-900/50">Price on request</p>}
            </div>
            <button onClick={() => add(p.id, p.name)} className="btn btn-dark !px-4 !py-3" aria-label={`Add ${p.name} to order list`}>
              <Plus size={16} /> Add
            </button>
          </div>
        </div>
      </motion.div>
    </motion.article>
  )
}
