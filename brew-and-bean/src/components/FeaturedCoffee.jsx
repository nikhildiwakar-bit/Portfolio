import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Plus } from 'lucide-react'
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
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="[perspective:1200px]"
    >
      <TiltCard className="group h-full" max={4}>
        <article className="flex h-full flex-col overflow-hidden rounded-md border border-cream/10 bg-espresso-800 transition-colors duration-500 [transform-style:preserve-3d] hover:border-caramel/50">
          <button type="button" onClick={onOpen} aria-label={`View details for ${product.name}`} className="relative block aspect-[4/5] w-full overflow-hidden">
            <CoffeeImage src={product.img} art={product.art} alt={product.name} className="h-full w-full" imgClassName="transition-transform duration-[1400ms] ease-out group-hover:scale-105" />
          </button>
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-serif text-xl leading-tight text-cream">{product.name}</h3>
              <span className="text-sm text-caramel-400 tabular-nums">{money(product.price)}</span>
            </div>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-cream/40">{product.tag}</p>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-cream/65">{product.description}</p>
            <div className="mt-5 flex items-center gap-4">
              <button
                type="button"
                onClick={onAdd}
                className={`flex flex-1 items-center justify-center gap-2 rounded-sm py-3 text-xs font-medium uppercase tracking-[0.16em] transition-colors duration-300 active:translate-y-px ${added ? 'bg-olive text-cream' : 'bg-caramel text-ink hover:bg-caramel-400'}`}
              >
                {added ? <><Check className="h-4 w-4" /> Added</> : <><Plus className="h-4 w-4" /> Add to cart</>}
              </button>
              <button type="button" onClick={onOpen} className="text-xs uppercase tracking-[0.16em] text-cream/60 underline-offset-4 transition hover:text-cream hover:underline">
                Details
              </button>
            </div>
          </div>
        </article>
      </TiltCard>
    </motion.li>
  )
}

export default function FeaturedCoffee() {
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  // The hero's quick-pick tiles ask for a category by event
  useEffect(() => {
    const on = (e) => setFilter(e.detail)
    window.addEventListener('bb:filter', on)
    return () => window.removeEventListener('bb:filter', on)
  }, [])
  const list = products.filter((p) => filter === 'all' || p.category === filter)

  return (
    <section id="coffee" className="bg-espresso-900 py-24 text-cream sm:py-32">
      <div className="container-x">
        <SectionHeading light eyebrow="01 · The coffee" title="What we pour every day" text="Eight drinks we make all day. Order a few here and we’ll bring them over, or come and sit down." />

        <div role="group" aria-label="Filter coffee by category" className="mb-10 flex flex-wrap gap-x-7 gap-y-2 border-b border-cream/10">
          {categories.map((c) => {
            const on = filter === c.id
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => setFilter(c.id)} className={`relative pb-3 text-sm uppercase tracking-[0.16em] transition-colors ${on ? 'text-cream' : 'text-cream/45 hover:text-cream/80'}`}>
                {c.label}
                {on && <motion.span layoutId="filter-underline" className="absolute inset-x-0 -bottom-px h-px bg-caramel" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              </button>
            )
          })}
        </div>

        <motion.ul layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
