import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { CATEGORIES, PRODUCTS, type CategoryId } from '../data/content'
import { Eyebrow, Reveal, SplitHeading, Wave } from './Reveal'
import ProductCard from './ProductCard'
import { FruitArt } from './FruitArt'

export default function Menu() {
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const list = cat === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === cat)
  const tabs = [{ id: 'all' as const, label: 'All' }, ...CATEGORIES]

  return (
    <section id="menu" className="section-pad relative overflow-hidden bg-coconut" aria-labelledby="menu-title">
      <div className="pointer-events-none absolute -right-20 top-10 opacity-60"><FruitArt kind="orange" size={220} className="float" style={{ ['--r' as string]: '10deg' }} /></div>
      <div className="pointer-events-none absolute -left-10 bottom-24 hidden opacity-60 md:block"><FruitArt kind="melon" size={170} className="float" style={{ ['--d' as string]: '8s' }} /></div>
      <div className="container-x relative">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Eyebrow>Our Menu</Eyebrow></Reveal>
          <SplitHeading id="menu-title" text="Pick Your *Fresh* Favourite" className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl" />
          <Reveal delay={0.15}><p className="mx-auto mt-5 max-w-xl text-forest-900/65">Add drinks to your order list and send it to us on WhatsApp, or just walk in. Prices are being confirmed — ask us at the counter.</p></Reveal>
        </div>

        <Reveal delay={0.1} className="mt-10">
          <div role="tablist" aria-label="Menu categories" className="no-scrollbar flex flex-wrap justify-center gap-2">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={cat === t.id} onClick={() => setCat(t.id)}
                className={`relative rounded-full px-5 py-2.5 text-sm font-bold transition-colors ${cat === t.id ? 'text-white' : 'bg-white text-forest-900/70 ring-1 ring-forest-900/10 hover:text-orange'}`}>
                {cat === t.id && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-orange to-melon shadow-glow" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
        </Reveal>

        <motion.div layout className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((p) => <ProductCard key={p.id} p={p} />)}
          </AnimatePresence>
        </motion.div>
        <p className="mt-10 text-center text-sm text-forest-900/55">Typical spend: ₹1 – ₹200 per person.</p>
      </div>
      <Wave fill="#072A21" />
    </section>
  )
}
