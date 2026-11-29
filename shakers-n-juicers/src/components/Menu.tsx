import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { CATEGORIES, PRODUCTS, type CategoryId } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'
import ProductCard from './ProductCard'

export default function Menu() {
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const list = cat === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === cat)
  const tabs = [{ id: 'all' as const, label: 'All' }, ...CATEGORIES]

  return (
    <section id="menu" className="section-pad bg-coconut" aria-labelledby="menu-title">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Reveal><Eyebrow>Our menu</Eyebrow></Reveal>
            <SplitHeading id="menu-title" text="Pick your *fresh* favourite" className="mt-4 text-4xl font-semibold leading-[1.05] text-forest sm:text-6xl" />
          </div>
          <Reveal delay={0.1}><p className="max-w-sm text-ink/65">Add drinks to your order list and send it to us on WhatsApp — or just walk in. Prices are being confirmed; ask us at the counter.</p></Reveal>
        </div>

        <div role="tablist" aria-label="Menu categories" className="no-scrollbar -mx-5 mt-9 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={cat === t.id} onClick={() => setCat(t.id)}
              className={`relative shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition-colors ${cat === t.id ? 'text-white' : 'border border-ink/15 text-ink/70 hover:border-melon hover:text-melon'}`}>
              {cat === t.id && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>

        <motion.div layout className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {list.map((p) => <ProductCard key={p.id} p={p} />)}
          </AnimatePresence>
        </motion.div>
        <p className="mt-10 text-center text-sm text-ink/55">Typical spend: ₹1 – ₹200 per person. Items and availability may vary by day.</p>
      </div>
    </section>
  )
}
