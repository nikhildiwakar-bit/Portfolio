import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, ShoppingBag, X } from 'lucide-react'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'
import { money, useCart } from '../context/CartContext'

function Meter({ label, value }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-20 text-cream/60">{label}</span>
      <div className="flex flex-1 gap-1.5" role="img" aria-label={`${label} ${value} out of 5`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <motion.span
            key={i}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.25 + i * 0.06 }}
            className={`h-1.5 flex-1 origin-left rounded-full ${i < value ? 'bg-caramel' : 'bg-cream/15'}`}
          />
        ))}
      </div>
    </div>
  )
}

export default function ProductModal({ product, onClose }) {
  const { add, setOpen } = useCart()
  const [qty, setQty] = useState(1)

  useEffect(() => {
    if (!product) return undefined
    setQty(1)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', esc)
    }
  }, [product, onClose])

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-[65] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-ink/80 backdrop-blur-sm" />
          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
            className="relative grid max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-espresso-900 text-cream shadow-2xl ring-1 ring-cream/10 sm:rounded-3xl md:grid-cols-2"
          >
            <button type="button" onClick={onClose} aria-label="Close details" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-ink/70 backdrop-blur transition hover:bg-caramel hover:text-ink">
              <X className="h-5 w-5" />
            </button>
            <CoffeeImage src={product.img} art={product.art} position={product.pos} alt="" className="aspect-[4/3] w-full md:aspect-auto md:min-h-[480px]" />
            <div className="flex flex-col p-7 sm:p-10">
              <p className="eyebrow !text-caramel-400">{product.tag}</p>
              <h3 className="mt-3 font-serif text-3xl sm:text-4xl">{product.name}</h3>
              <p className="mt-2 font-serif text-2xl text-caramel">{money(product.price)}</p>
              <p className="mt-5 leading-relaxed text-cream/70">{product.description}</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {product.taste.map((t) => <li key={t} className="rounded-full border border-cream/20 px-3 py-1 text-xs text-cream/80">{t}</li>)}
              </ul>
              <div className="mt-6 space-y-3">{Object.entries(product.notes).map(([k, v]) => <Meter key={k} label={k} value={v} />)}</div>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-cream/10 pt-5 text-sm">
                <div><dt className="text-cream/50">Roast</dt><dd>{product.roast}</dd></div>
                <div><dt className="text-cream/50">Serving</dt><dd>{product.size}</dd></div>
              </dl>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-8">
                <div className="flex items-center rounded-full border border-cream/25">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream/10"><Minus className="h-4 w-4" /></button>
                  <span className="w-8 text-center tabular-nums" aria-live="polite">{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Increase quantity" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream/10"><Plus className="h-4 w-4" /></button>
                </div>
                <Button className="flex-1" onClick={() => { add(product, qty); onClose(); setOpen(true) }}>
                  <ShoppingBag className="h-4 w-4" /> Add · {money(product.price * qty)}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
