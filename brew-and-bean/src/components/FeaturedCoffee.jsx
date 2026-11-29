import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Eye, Plus } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import CoffeeImage from './ui/CoffeeImage'
import TiltCard from './ui/TiltCard'
import ProductModal from './ProductModal'
import { categories, products } from '../data/products'
import { money, useCart } from '../context/CartContext'

function ProductCard({ product, onOpen }) {
  const { add } = useCart()
  const [added, setAdded] = useState(false)

  const onAdd = () => {
    add(product)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 30, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="[perspective:1200px]"
    >
      <TiltCard className="group h-full rounded-3xl">
        <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-cream/10 bg-gradient-to-b from-espresso-700/70 to-espresso-800 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] transition-shadow duration-500 [transform-style:preserve-3d] hover:shadow-[0_40px_80px_-25px_rgba(0,0,0,0.95),0_0_0_1px_rgba(184,121,69,0.4)]">
          <button type="button" onClick={onOpen} aria-label={`View details for ${product.name}`} className="relative block aspect-[4/5] w-full overflow-hidden text-left">
            <CoffeeImage src={product.img} art={product.art} alt={`${product.name}`} className="h-full w-full" imgClassName="transition-transform duration-[1400ms] ease-out group-hover:scale-110" />
            <div className="absolute inset-0 bg-gradient-to-t from-espresso-900/80 via-transparent to-transparent" />
            <span className="absolute left-4 top-4 rounded-full bg-ink/70 px-3 py-1 text-[11px] font-medium uppercase tracking-widest text-cream backdrop-blur [transform:translateZ(30px)]">{product.tag}</span>
            <span className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-cream/90 px-3 py-1.5 text-xs font-medium text-espresso opacity-0 transition-all duration-300 group-hover:opacity-100 [transform:translateZ(40px)] translate-y-2 group-hover:translate-y-0">
              <Eye className="h-3.5 w-3.5" /> Details
            </span>
          </button>
          <div className="flex flex-1 flex-col p-6 [transform:translateZ(24px)]">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-serif text-2xl leading-tight text-cream">{product.name}</h3>
              <span className="font-serif text-xl text-caramel">{money(product.price)}</span>
            </div>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-cream/65">{product.description}</p>
            <button
              type="button"
              onClick={onAdd}
              className={`mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-medium transition-all duration-300 active:scale-[0.96] ${added ? 'bg-olive text-cream' : 'bg-caramel text-ink hover:bg-caramel-400 hover:shadow-lg hover:shadow-caramel/30'}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={added ? 'a' : 'b'} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.18 }} className="flex items-center gap-2">
                  {added ? <><Check className="h-4 w-4" /> Added</> : <><Plus className="h-4 w-4" /> Add to Cart</>}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </article>
      </TiltCard>
    </motion.li>
  )
}

export default function FeaturedCoffee() {
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const list = products.filter((p) => filter === 'all' || p.category === filter)

  return (
    <section id="coffee" className="relative overflow-hidden bg-espresso-900 py-24 text-cream sm:py-32">
      <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-[60rem] -translate-x-1/2 rounded-full bg-caramel/10 blur-3xl" aria-hidden="true" />
      <div className="container-x relative">
        <SectionHeading light eyebrow="Featured Coffee" title="Crafted for the Ritual" text="Eight signatures our guests return for — each one dialled in daily by our baristas." />

        <div role="group" aria-label="Filter coffee by category" className="mx-auto mb-12 flex w-fit max-w-full gap-2 overflow-x-auto rounded-full border border-cream/10 bg-cream/5 p-1.5">
          {categories.map((c) => {
            const on = filter === c.id
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => setFilter(c.id)} className={`relative whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-medium transition-colors ${on ? 'text-ink' : 'text-cream/70 hover:text-cream'}`}>
                {on && <motion.span layoutId="filter-pill" className="absolute inset-0 rounded-full bg-caramel" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className="relative">{c.label}</span>
              </button>
            )
          })}
        </div>

        <motion.ul layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {list.map((p) => <ProductCard key={p.id} product={p} onOpen={() => setSelected(p)} />)}
          </AnimatePresence>
        </motion.ul>
        <p className="sr-only" role="status">{list.length} drinks shown</p>
      </div>
      <ProductModal product={selected} onClose={() => setSelected(null)} />
    </section>
  )
}
